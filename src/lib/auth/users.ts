import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "../../db";
import { sessions, users } from "../../db/schema";
import { hashPassword, passwordSchema, usernameSchema } from "./password";

const activeUsername = (username: string) =>
  and(eq(sql`lower(${users.username})`, username.trim().toLowerCase()), isNull(users.deletedAt));

export async function findActiveUser(username: string) {
  const [user] = await getDb().select().from(users).where(activeUsername(username));
  return user;
}

export async function createUser(input: { username: string; password: string; timezone: string }) {
  const username = usernameSchema.parse(input.username);
  const passwordHash = await hashPassword(passwordSchema.parse(input.password));
  const [user] = await getDb()
    .insert(users)
    .values({ username, passwordHash, timezone: input.timezone })
    .onConflictDoNothing()
    .returning();
  if (!user) throw new Error(`Username "${username}" is already in use`);
  return user;
}

/** Changes the password and logs the user out everywhere. */
export async function resetPassword(username: string, password: string) {
  const passwordHash = await hashPassword(passwordSchema.parse(password));
  await getDb().transaction(async (tx) => {
    const [user] = await tx
      .update(users)
      .set({ passwordHash })
      .where(activeUsername(username))
      .returning({ id: users.id });
    if (!user) throw new Error(`No active user named "${username}"`);
    await tx.delete(sessions).where(eq(sessions.userId, user.id));
  });
}
