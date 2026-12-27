import { and, eq, gt, lt, sql } from "drizzle-orm";
import { getDb } from "../../db";
import { loginAttempts } from "../../db/schema";
import { verifyPassword } from "./password";
import { findActiveUser } from "./users";

export const LOCK_MINUTES = 15;
export const MAX_PER_USERNAME = 5;
/** Higher than the username limit, because people at home share one IP address. */
export const MAX_PER_IP = 20;

export type LoginResult =
  | { ok: true; userId: number }
  | { ok: false; reason: "invalid" | "blocked" };

export async function login(usernameInput: string, password: string, ip: string): Promise<LoginResult> {
  const db = getDb();
  const username = usernameInput.trim().toLowerCase().slice(0, 100);
  const since = new Date(Date.now() - LOCK_MINUTES * 60_000);

  // Record the attempt before checking the password, so parallel guesses are counted too.
  const allowed = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('login'))`);
    await tx.delete(loginAttempts).where(lt(loginAttempts.createdAt, since));
    const byName = await tx.$count(
      loginAttempts,
      and(eq(loginAttempts.username, username), gt(loginAttempts.createdAt, since)),
    );
    const byIp = await tx.$count(
      loginAttempts,
      and(eq(loginAttempts.ip, ip), gt(loginAttempts.createdAt, since)),
    );
    if (byName >= MAX_PER_USERNAME || byIp >= MAX_PER_IP) return false;
    await tx.insert(loginAttempts).values({ username, ip });
    return true;
  });
  if (!allowed) return { ok: false, reason: "blocked" };

  const user = await findActiveUser(username);
  if (!(await verifyPassword(user?.passwordHash, password)) || !user) {
    return { ok: false, reason: "invalid" };
  }
  await db.delete(loginAttempts).where(eq(loginAttempts.username, username));
  return { ok: true, userId: user.id };
}
