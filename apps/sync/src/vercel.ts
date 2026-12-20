import { neon } from "@neondatabase/serverless";
import { createService, type Service } from "./server.js";

let service: Service | undefined;

/** The service on Vercel, over the Postgres database its Neon integration provides. */
export function hosted(): Service {
  if (service === undefined) {
    const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
    if (url === undefined || url === "") {
      throw new Error("Set DATABASE_URL to the Postgres database the records go in.");
    }
    const query = neon(url);
    service = createService({
      sql: { query: (text, params) => query.query(text, params ?? []) },
      maxSpaces: Number(process.env.SINAI_MAX_SPACES ?? 10),
    });
  }
  return service;
}
