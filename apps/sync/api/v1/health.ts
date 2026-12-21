import { ANYWHERE, VERSION } from "../../src/server.js";

/** Answers without touching the database, so the app can check an address before using it. */
export function GET(): Response {
  return Response.json({ ok: true, version: VERSION }, { headers: ANYWHERE });
}
