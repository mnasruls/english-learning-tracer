import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type Db = PostgresJsDatabase<typeof schema>;
const store = globalThis as typeof globalThis & { __db?: { db: Db; close: () => Promise<void> } };

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
  // prepare: false is needed for Neon's pooled connections.
  const client = postgres(url, { max: 5, prepare: false, idle_timeout: 20 });
  return { db: drizzle(client, { schema }), close: () => client.end() };
}

/** Connects on first use, so `next build` works without a database. */
export function getDb(): Db {
  store.__db ??= connect();
  return store.__db.db;
}

export async function closeDb() {
  await store.__db?.close();
  store.__db = undefined;
}
