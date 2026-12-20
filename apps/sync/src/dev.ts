/**
 * The sync server on this machine, over an embedded Postgres, for trying sync without a
 * hosted database: `pnpm --filter sync dev`. Records are kept in memory unless
 * SINAI_SYNC_DATA names a folder to keep them in. PORT sets the port (default 8787).
 */
import { createServer } from "node:http";
import { PGlite } from "@electric-sql/pglite";
import { createService } from "./server.js";

const folder = process.env.SINAI_SYNC_DATA;
const database = folder === undefined ? new PGlite() : new PGlite(folder);
const service = createService({
  sql: { query: async (text, params) => (await database.query(text, params)).rows as never },
  maxSpaces: Number(process.env.SINAI_MAX_SPACES ?? 10),
});
const port = Number(process.env.PORT ?? 8787);

createServer(async (incoming, outgoing) => {
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [name, value] of Object.entries(incoming.headers)) {
    if (typeof value === "string") headers.set(name, value);
  }
  const method = incoming.method ?? "GET";
  const request = new Request(`http://localhost:${port}${incoming.url ?? "/"}`, {
    method,
    headers,
    ...(method === "GET" || method === "HEAD" ? {} : { body: Buffer.concat(chunks) }),
  });
  const response = await service.handle(request);
  outgoing.writeHead(response.status, Object.fromEntries(response.headers));
  outgoing.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, () => {
  console.log(`Sinai sync on http://localhost:${port} (${folder ?? "in memory"})`);
});
