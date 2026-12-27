import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

/** Recreates the test database from the migrations before every run. */
export default async function setup() {
  const url = new URL(
    process.env.TEST_DATABASE_URL ?? "postgres://english:english@localhost:5433/english_test",
  );
  const name = url.pathname.slice(1);
  if (!name.endsWith("_test")) throw new Error(`Refusing to reset "${name}": name must end in _test`);

  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";
  const admin = postgres(adminUrl.href, { max: 1, onnotice: () => {} });
  await admin.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await admin.unsafe(`CREATE DATABASE "${name}"`);
  await admin.end();

  const client = postgres(url.href, { max: 1, onnotice: () => {} });
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  await client.end();
}
