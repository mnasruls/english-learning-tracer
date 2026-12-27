import { migrate } from "drizzle-orm/postgres-js/migrator";
import { getDb } from "../src/db";
import { run } from "./prompt";

run(async () => {
  await migrate(getDb(), { migrationsFolder: "drizzle" });
  console.log("Database is up to date");
});
