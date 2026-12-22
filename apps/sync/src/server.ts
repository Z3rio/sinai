/**
 * The sync server. It keeps sealed records for each space and hands them out in the order they
 * were written; it cannot read them. The protocol is in docs/sync.md.
 */

/** The database, as much of it as the server needs: one query at a time. */
export interface Sql {
  query(text: string, params?: unknown[]): Promise<Record<string, unknown>[]>;
}

export interface Options {
  sql: Sql;
  /** How many spaces the server takes before it turns new ones away. */
  maxSpaces: number;
}

export const VERSION = 1;
/** Records in one push, and in one page of a pull. */
export const PAGE = 500;
/** A sealed record of 64 KiB, in base64url. */
const MAX_DATA = Math.ceil((64 * 1024 * 4) / 3) + 4;
/** Deleted spaces remembered, so that making and deleting them cannot fill the database. */
export const MAX_DELETED = 1000;
/** Vercel takes bodies up to 4.5 MB. */
const MAX_BODY = 4_400_000;

const SCHEMA = [
  `create table if not exists spaces (
     id text primary key,
     password text not null,
     seq bigint not null default 0,
     created timestamptz not null default now()
   )`,
  `create table if not exists records (
     space text not null references spaces (id),
     id text not null,
     seq bigint not null,
     data text not null,
     primary key (space, id)
   )`,
  "create index if not exists records_in_order on records (space, seq, id)",
  // When the reader deleted it. The row stays, so that a device still syncing is told, and does
  // not make the space again by asking for it.
  "alter table spaces add column if not exists deleted timestamptz",
];

const ID = /^[0-9a-f]{32}$/;
const DATA = /^[A-Za-z0-9_-]+$/;
const PASSWORD = /^[A-Za-z0-9_-]{16,128}$/;
const CURSOR = /^(\d{1,18})\.([0-9a-f]{32})$/;

class Refusal extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface Service {
  handle(request: Request): Promise<Response>;
}

export function createService({ sql, maxSpaces }: Options): Service {
  let ready: Promise<void> | undefined;
  const prepare = () => {
    ready ??= (async () => {
      for (const statement of SCHEMA) await sql.query(statement);
    })().catch((error: unknown) => {
      ready = undefined;
      throw error;
    });
    return ready;
  };

  /**
   * The space a request is for, once its password checks out, and whether it was deleted. A new
   * space is made here.
   */
  async function enter(request: Request): Promise<{ space: string; deleted: boolean }> {
    const space = request.headers.get("sinai-space") ?? "";
    const password = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
    if (!ID.test(space) || !PASSWORD.test(password)) {
      throw new Refusal(401, "This needs a space and its password.");
    }
    const hash = await sha256(password);
    await prepare();
    await sql.query(
      `insert into spaces (id, password)
       select $1, $2 where (select count(*) from spaces where deleted is null) < $3
         and (select count(*) from spaces where deleted is not null) < $4
       on conflict (id) do nothing`,
      [space, hash, maxSpaces, MAX_DELETED],
    );
    const [row] = await sql.query(
      "select password, deleted is not null as deleted from spaces where id = $1",
      [space],
    );
    if (row === undefined) throw new Refusal(403, "This server takes no new spaces.");
    if (!same(String(row.password), hash)) throw new Refusal(401, "Wrong password for this space.");
    return { space, deleted: row.deleted === true };
  }

  /** The space of a request that needs it to be there still. */
  async function enterKept(request: Request): Promise<string> {
    const { space, deleted } = await enter(request);
    if (deleted) {
      throw new Refusal(
        410,
        "The copy on the server was deleted. Your notes are still on this device. To sync again, turn off sync and start with a new key.",
      );
    }
    return space;
  }

  async function pull(request: Request): Promise<Response> {
    const space = await enterKept(request);
    const after = new URL(request.url).searchParams.get("after");
    let seq = "0";
    let id = "";
    if (after !== null && after !== "") {
      const parts = CURSOR.exec(after);
      if (parts === null) throw new Refusal(400, "That is not a cursor from this server.");
      [, seq = "0", id = ""] = parts;
    }
    const rows = await sql.query(
      `select id, data, seq::text as seq from records
       where space = $1 and (seq, id) > ($2::bigint, $3)
       order by seq, id
       limit $4`,
      [space, seq, id, PAGE + 1],
    );
    const more = rows.length > PAGE;
    const page = rows.slice(0, PAGE);
    const last = page.at(-1);
    return json({
      records: page.map((row) => ({ id: String(row.id), data: String(row.data) })),
      cursor: last === undefined ? (after ?? "") : `${String(last.seq)}.${String(last.id)}`,
      more,
    });
  }

  async function push(request: Request): Promise<Response> {
    const space = await enterKept(request);
    const text = await request.text();
    if (text.length > MAX_BODY) throw new Refusal(413, "Send fewer records at a time.");
    const records = parseRecords(text);
    if (records.length > 0) {
      await sql.query(
        `with bump as (
           update spaces set seq = seq + 1 where id = $1 and deleted is null returning seq
         )
         insert into records (space, id, seq, data)
         select $1, r.id, bump.seq, r.data
         from bump, json_to_recordset($2::json) as r (id text, data text)
         on conflict (space, id) do update set seq = excluded.seq, data = excluded.data`,
        [space, JSON.stringify(records)],
      );
    }
    return json({ ok: true });
  }

  /** Deletes a space and all it holds, for good. Asked again, it does the same. */
  async function remove(request: Request): Promise<Response> {
    const { space } = await enter(request);
    // First marked, then emptied: a push under way is waited for, and a later one writes nothing.
    await sql.query("update spaces set deleted = now() where id = $1", [space]);
    await sql.query("delete from records where space = $1", [space]);
    return json({ ok: true });
  }

  return {
    async handle(request) {
      const path = new URL(request.url).pathname.replace(/\/+$/, "");
      // A browser asks first whether a page elsewhere (Sinai on the web) may send the headers.
      if (request.method === "OPTIONS") {
        return new Response(null, {
          status: 204,
          headers: {
            ...ANYWHERE,
            "access-control-allow-methods": "GET, POST, DELETE",
            "access-control-allow-headers": "authorization, content-type, sinai-space",
            "access-control-max-age": "86400",
          },
        });
      }
      try {
        if (path.endsWith("/v1/health") && request.method === "GET") {
          return json({ ok: true, version: VERSION });
        }
        if (path.endsWith("/v1/records")) {
          if (request.method === "GET") return await pull(request);
          if (request.method === "POST") return await push(request);
          if (request.method === "DELETE") return await remove(request);
          return json({ error: "Use GET, POST or DELETE." }, 405);
        }
        return json({ error: "Nothing here." }, 404);
      } catch (error) {
        if (error instanceof Refusal) return json({ error: error.message }, error.status);
        console.error(error);
        return json({ error: "The server could not do that." }, 500);
      }
    },
  };
}

/** The records of a push, checked. A record sent twice counts once, the later one. */
function parseRecords(text: string): { id: string; data: string }[] {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Refusal(400, "The body is not JSON.");
  }
  const list = (body as { records?: unknown } | null)?.records;
  if (!Array.isArray(list)) throw new Refusal(400, "Send { records: [...] }.");
  if (list.length > PAGE) throw new Refusal(413, `Send at most ${PAGE} records at a time.`);
  const records = new Map<string, string>();
  for (const item of list as unknown[]) {
    const { id, data } = (item ?? {}) as { id?: unknown; data?: unknown };
    if (typeof id !== "string" || !ID.test(id)) throw new Refusal(400, "A record id is wrong.");
    if (typeof data !== "string" || !DATA.test(data)) {
      throw new Refusal(400, `Record ${id} is not sealed data.`);
    }
    if (data.length > MAX_DATA) throw new Refusal(413, `Record ${id} is too large.`);
    records.delete(id);
    records.set(id, data);
  }
  return [...records].map(([id, data]) => ({ id, data }));
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Compares two hashes in time that does not depend on where they differ. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

/**
 * Any page may ask: Sinai on the web runs in a browser, at an address of its own. That gives a
 * page elsewhere nothing, as a request needs the space's password, which travels in a header,
 * not a cookie, and what comes back is sealed.
 */
export const ANYWHERE = { "access-control-allow-origin": "*" };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...ANYWHERE },
  });
}
