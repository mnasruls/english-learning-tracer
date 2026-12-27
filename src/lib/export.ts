import { eq, inArray } from "drizzle-orm";
import { getDb } from "../db";
import * as t from "../db/schema";
import type { SessionUser } from "./auth/sessions";

/** Everything saved about one user, without password or session data. */
export async function exportData(user: SessionUser) {
  const db = getDb();
  const attempts = await db.query.attempts.findMany({ where: eq(t.attempts.userId, user.id) });
  const conversations = await db.query.conversations.findMany({ where: eq(t.conversations.userId, user.id) });
  return {
    exportedAt: new Date().toISOString(),
    user,
    exercises: attempts.length
      ? await db
          .select({ id: t.exercises.id, slug: t.exercises.slug, title: t.exercises.title, level: t.exercises.level })
          .from(t.exercises)
          .where(inArray(t.exercises.id, [...new Set(attempts.map((a) => a.exerciseId))]))
      : [],
    attempts,
    assessments: await db.query.assessments.findMany({ where: eq(t.assessments.userId, user.id) }),
    mistakes: await db.query.mistakes.findMany({ where: eq(t.mistakes.userId, user.id) }),
    pronunciation: await db.query.pronunciationResults.findMany({
      where: eq(t.pronunciationResults.userId, user.id),
    }),
    conversations: conversations.map(({ id, level, title, status, startedAt }) => ({
      id,
      level,
      title,
      status,
      startedAt,
    })),
    messages: conversations.length
      ? await db
          .select({
            conversationId: t.messages.conversationId,
            role: t.messages.role,
            text: t.messages.text,
            inputMode: t.messages.inputMode,
            createdAt: t.messages.createdAt,
          })
          .from(t.messages)
          .where(inArray(t.messages.conversationId, conversations.map((c) => c.id)))
          .orderBy(t.messages.id)
      : [],
    weeklyReports: await db.query.progressReports.findMany({ where: eq(t.progressReports.userId, user.id) }),
    words: await db.query.words.findMany({ where: eq(t.words.userId, user.id) }),
    mistakeQuizzes: await db.query.mistakeQuizzes.findMany({ where: eq(t.mistakeQuizzes.userId, user.id) }),
  };
}
