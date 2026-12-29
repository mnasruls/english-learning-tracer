import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { createUser } from "@/lib/auth/users";

export const PASSWORD = "correct horse battery";

export async function resetDb() {
  await getDb().execute(sql`truncate users, login_attempts, exercises, explanations restart identity cascade`);
}

export const makeUser = (username = "budi", timezone = "Asia/Jakarta") =>
  createUser({ username, password: PASSWORD, timezone });
