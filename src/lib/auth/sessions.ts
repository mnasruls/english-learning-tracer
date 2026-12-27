import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { getDb } from "../../db";
import { sessions, users } from "../../db/schema";

export const SESSION_DAYS = 30;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const db = getDb();
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({ userId, tokenHash: hashToken(token), expiresAt });
  return { token, expiresAt };
}

export async function getSessionUser(token: string) {
  const [row] = await getDb()
    .select({
      id: users.id,
      username: users.username,
      currentLevel: users.currentLevel,
      timezone: users.timezone,
      placedAt: users.placedAt,
      dailyGoal: users.dailyGoal,
      shareProgress: users.shareProgress,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        gt(sessions.expiresAt, new Date()),
        isNull(users.deletedAt),
      ),
    );
  return row;
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;

export async function deleteSession(token: string) {
  await getDb().delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}
