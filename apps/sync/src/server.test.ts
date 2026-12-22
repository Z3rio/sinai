import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { createService, MAX_DELETED, PAGE, type Service } from "./server";

const SPACE = "0123456789abcdef0123456789abcdef";
const OTHER = "fedcba9876543210fedcba9876543210";
const PASSWORD = "c2VjcmV0LXBhc3N3b3JkLWZvci10ZXN0cw";

const id = (n: number) => n.toString(16).padStart(32, "0");

let database: PGlite;
let service: Service;

const serve = () =>
  createService({
    sql: { query: async (text, params) => (await database.query(text, params)).rows as never },
    maxSpaces: 2,
  });

// Postgres starts in the hook, with time to spare on a slow runner, so a test's own limit
// covers only what it tests.
beforeEach(async () => {
  database = new PGlite();
  await database.waitReady;
  service = serve();
}, 30_000);

function call(
  method: string,
  path: string,
  {
    space = SPACE,
    password = PASSWORD,
    body,
  }: { space?: string; password?: string; body?: unknown } = {},
) {
  return service.handle(
    new Request(`https://sync.example${path}`, {
      method,
      headers: { "sinai-space": space, authorization: `Bearer ${password}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
}

async function pull(after?: string, options: { space?: string; password?: string } = {}) {
  const response = await call(
    "GET",
    `/api/v1/records${after === undefined ? "" : `?after=${after}`}`,
    options,
  );
  expect(response.status).toBe(200);
  return (await response.json()) as {
    records: { id: string; data: string }[];
    cursor: string;
    more: boolean;
  };
}

const push = (records: { id: string; data: string }[], options = {}) =>
  call("POST", "/api/v1/records", { ...options, body: { records } });

describe("the sync server", () => {
  it("answers that it is there", async () => {
    const response = await service.handle(new Request("https://sync.example/api/v1/health"));
    expect(await response.json()).toEqual({ ok: true, version: 1 });
  });

  it("lets a page at another address, Sinai on the web, ask", async () => {
    const asked = await service.handle(
      new Request("https://sync.example/api/v1/records", { method: "OPTIONS" }),
    );
    expect(asked.status).toBe(204);
    expect(asked.headers.get("access-control-allow-origin")).toBe("*");
    expect(asked.headers.get("access-control-allow-headers")).toContain("sinai-space");
    expect(asked.headers.get("access-control-allow-methods")).toContain("DELETE");
    const answered = await service.handle(new Request("https://sync.example/api/v1/health"));
    expect(answered.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("starts a space with its first request and keeps it to that password", async () => {
    expect(await pull()).toEqual({ records: [], cursor: "", more: false });
    expect((await push([{ id: id(1), data: "AQID" }])).status).toBe(200);

    const wrong = await call("GET", "/api/v1/records", { password: `${PASSWORD}x` });
    expect(wrong.status).toBe(401);
    const missing = await service.handle(new Request("https://sync.example/api/v1/records"));
    expect(missing.status).toBe(401);
  });

  it("hands out what was written since the cursor, and only to its own space", async () => {
    await push([
      { id: id(2), data: "two" },
      { id: id(1), data: "one" },
    ]);
    const first = await pull();
    expect(first.records.map((record) => record.data)).toEqual(["one", "two"]);

    await push([{ id: id(1), data: "one-again" }]);
    const second = await pull(first.cursor);
    expect(second.records).toEqual([{ id: id(1), data: "one-again" }]);
    expect((await pull(second.cursor)).records).toEqual([]);

    expect((await pull(undefined, { space: OTHER })).records).toEqual([]);
  });

  it("pages through a large space without losing a record", async () => {
    const all = Array.from({ length: PAGE + 20 }, (_, n) => ({ id: id(n), data: `r${n}` }));
    await push(all.slice(0, PAGE));
    await push(all.slice(PAGE));
    const seen: string[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page = await pull(cursor);
      seen.push(...page.records.map((record) => record.data));
      cursor = page.cursor;
      if (!page.more) break;
    }
    expect(seen.sort()).toEqual(all.map((record) => record.data).sort());
  });

  it("keeps the later of a record sent twice in one push", async () => {
    await push([
      { id: id(1), data: "first" },
      { id: id(1), data: "second" },
    ]);
    expect((await pull()).records).toEqual([{ id: id(1), data: "second" }]);
  });

  it("turns away what does not fit", async () => {
    expect((await push([{ id: "not-an-id", data: "x" }])).status).toBe(400);
    expect((await push([{ id: id(1), data: "has spaces" }])).status).toBe(400);
    expect((await push([{ id: id(1), data: "A".repeat(100_000) }])).status).toBe(413);
    const many = Array.from({ length: PAGE + 1 }, (_, n) => ({ id: id(n), data: "x" }));
    expect((await push(many)).status).toBe(413);
    expect((await call("GET", "/api/v1/records?after=nonsense")).status).toBe(400);
  });

  it("takes no more spaces than it was told to", async () => {
    await pull();
    await pull(undefined, { space: OTHER });
    const third = await call("GET", "/api/v1/records", { space: id(3) });
    expect(third.status).toBe(403);
  });

  it("deletes a space for good, and nobody else's", async () => {
    await push([{ id: id(1), data: "mine" }]);
    await push([{ id: id(1), data: "theirs" }], { space: OTHER });
    const { cursor } = await pull();

    const wrong = await call("DELETE", "/api/v1/records", { password: `${PASSWORD}x` });
    expect(wrong.status).toBe(401);
    expect((await pull()).records).toHaveLength(1);

    expect((await call("DELETE", "/api/v1/records")).status).toBe(200);
    // Its answer may have been lost on the way: asking again is no error.
    expect((await call("DELETE", "/api/v1/records")).status).toBe(200);
    const left = await database.query("select space, data from records");
    expect(left.rows).toEqual([{ space: OTHER, data: "theirs" }]);

    // A device that still syncs is told, and brings nothing back, from the start or from its place.
    for (const path of ["/api/v1/records", `/api/v1/records?after=${cursor}`]) {
      const told = await call("GET", path);
      expect(told.status).toBe(410);
      expect(((await told.json()) as { error: string }).error).toContain("was deleted");
    }
    expect((await push([{ id: id(2), data: "again" }])).status).toBe(410);
    expect((await database.query("select 1 from records")).rows).toHaveLength(1);

    // Its place is free again: this server takes two spaces.
    expect((await pull(undefined, { space: id(3) })).records).toEqual([]);
  });

  it("cannot be filled by making spaces and deleting them", async () => {
    await pull();
    await database.query(
      `insert into spaces (id, password, deleted)
       select 'gone' || n, 'x', now() from generate_series(1, $1::int) as n`,
      [MAX_DELETED],
    );
    expect((await call("DELETE", "/api/v1/records", { space: OTHER })).status).toBe(403);
    expect((await pull()).records).toEqual([]);
  });

  it("takes a database from before spaces could be deleted", async () => {
    await push([{ id: id(1), data: "kept" }]);
    await database.query("alter table spaces drop column deleted");
    service = serve();
    expect((await pull()).records).toEqual([{ id: id(1), data: "kept" }]);
  });
});
