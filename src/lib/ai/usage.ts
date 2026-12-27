import { and, eq, gt, sql } from "drizzle-orm";
import { getDb } from "../../db";
import { aiUsage } from "../../db/schema";
import { toAiError, type Usage } from "./client";
import { AiError } from "./errors";
import { DAILY_LIMITS, type AiKind } from "./kinds";

/** Checks the limit, runs the request, and records its tokens. */
export async function withUsage<T extends { usage: Usage }>(
  userId: number,
  kind: AiKind,
  request: () => Promise<T>,
): Promise<T> {
  const db = getDb();
  // Reserve a place first, so parallel requests cannot pass the limit together.
  const reservation = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('ai_usage'), ${userId})`);
    const used = await tx.$count(
      aiUsage,
      and(
        eq(aiUsage.userId, userId),
        eq(aiUsage.kind, kind),
        gt(aiUsage.createdAt, new Date(Date.now() - 86_400_000)),
      ),
    );
    if (used >= DAILY_LIMITS[kind]) throw new AiError("limit", false);
    const [row] = await tx.insert(aiUsage).values({ userId, kind }).returning({ id: aiUsage.id });
    return row!;
  });

  try {
    const result = await request();
    await db.update(aiUsage).set(result.usage).where(eq(aiUsage.id, reservation.id));
    return result;
  } catch (error) {
    const aiError = toAiError(error);
    console.error(`AI ${kind} failed: ${aiError.code}`, aiError.cause ?? "");
    if (!aiError.billed) await db.delete(aiUsage).where(eq(aiUsage.id, reservation.id));
    throw aiError;
  }
}
