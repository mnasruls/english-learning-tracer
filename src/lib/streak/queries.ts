import { and, eq, isNotNull, isNull, ne } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "../../db";
import { attempts, conversations, messages, mistakeQuizzes, users, wordReviews } from "../../db/schema";
import { dayKey } from "../progress/time";
import { computeStreak } from "./streak";

/** Every finished exercise, conversation and quiz counts once. Reviewing words counts once per day. */
export const loadActivityDays = cache(async (userId: number, timeZone: string) => {
  const db = getDb();
  const [done, talks, quizzes, reviews] = await Promise.all([
    db.select({ date: attempts.submittedAt }).from(attempts).where(eq(attempts.userId, userId)),
    db
      .selectDistinctOn([conversations.id], { date: conversations.startedAt })
      .from(conversations)
      .innerJoin(messages, and(eq(messages.conversationId, conversations.id), eq(messages.role, "user")))
      .where(eq(conversations.userId, userId)),
    db
      .select({ date: mistakeQuizzes.submittedAt })
      .from(mistakeQuizzes)
      .where(and(eq(mistakeQuizzes.userId, userId), isNotNull(mistakeQuizzes.submittedAt))),
    db.select({ date: wordReviews.createdAt }).from(wordReviews).where(eq(wordReviews.userId, userId)),
  ]);
  const days = [
    ...[...done, ...talks, ...quizzes].map(({ date }) => dayKey(date!, timeZone)),
    ...new Set(reviews.map(({ date }) => dayKey(date, timeZone))),
  ];
  const counts = new Map<string, number>();
  for (const day of days) counts.set(day, (counts.get(day) ?? 0) + 1);
  return counts;
});

type Person = { id: number; timezone: string; dailyGoal: number };

export async function loadStreak(user: Person) {
  const counts = await loadActivityDays(user.id, user.timezone);
  return computeStreak(counts, user.dailyGoal, dayKey(new Date(), user.timezone));
}

/** Other people who chose to share. Selects no texts, scores or mistakes. */
export async function loadFamily(userId: number) {
  const people = await getDb()
    .select({
      id: users.id,
      username: users.username,
      currentLevel: users.currentLevel,
      timezone: users.timezone,
      dailyGoal: users.dailyGoal,
    })
    .from(users)
    .where(and(eq(users.shareProgress, true), isNull(users.deletedAt), ne(users.id, userId)))
    .orderBy(users.username);
  return Promise.all(
    people.map(async (person) => {
      const counts = await loadActivityDays(person.id, person.timezone);
      const since = dayKey(new Date(Date.now() - 27 * 86_400_000), person.timezone);
      const recent = [...counts].filter(([day]) => day >= since);
      return {
        username: person.username,
        level: person.currentLevel,
        streak: (await loadStreak(person)).streak,
        activeDays: recent.length,
        activities: recent.reduce((n, [, count]) => n + count, 0),
      };
    }),
  );
}
