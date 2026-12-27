import { and, desc, eq, isNull, lt } from "drizzle-orm";
import { getDb } from "../../db";
import { progressReports } from "../../db/schema";
import { CATEGORY_LABELS } from "../ai/assessment-schema";
import { askStructured, toAiError } from "../ai/client";
import type { AiErrorCode } from "../ai/errors";
import { stepLabel } from "../ai/bands";
import { explanationStyle, HONESTY_RULES } from "../ai/rubric";
import { withUsage } from "../ai/usage";
import type { SessionUser } from "../auth/sessions";
import { listExercises } from "../exercises/queries";
import { loadSpeechProgress } from "../speech/queries";
import { loadProgress, recentMistakes } from "./queries";
import { reportSchema, type Report } from "./report-schema";
import { computeStats, type ProgressData, type Stats } from "./stats";
import { addDays, dayKey, weekStart } from "./time";

const SYSTEM = `You write a short weekly report for a person who is learning English.

The numbers were calculated by software and are correct. Explain them; never recalculate, change or add numbers.
- "last_4_weeks" and "previous_4_weeks" are the two periods to compare for trends.
- Skill trends are already decided. Never say a skill improved unless its trend is "improving". If it is "not_enough_data", say that it is too early to tell.
- Fewer mistakes per 100 words is better, but the number can rise when someone tries harder sentences.
- Recommend up to 3 exercises, only from the list of exercises, using their exact slug. Choose ones that fit the weakest points.
- Take examples only from the list of mistakes.

${HONESTY_RULES}
If there was no improvement, say so plainly and explain what to do about it.`;

/** The last full week, Monday to Sunday, in the user's timezone. */
export function lastWeek(now: Date, timeZone: string) {
  const start = addDays(weekStart(dayKey(now, timeZone)), -7);
  return { start, end: addDays(start, 6) };
}

export function wasActive(data: ProgressData, week: { start: string; end: string }, timeZone: string) {
  return data.activity.some(({ date }) => {
    const day = dayKey(date, timeZone);
    return day >= week.start && day <= week.end;
  });
}

export async function getLatestReport(userId: number) {
  const rows = await getDb()
    .select()
    .from(progressReports)
    .where(eq(progressReports.userId, userId))
    .orderBy(desc(progressReports.weekStart))
    .limit(5);
  return rows.find((r) => r.report !== null) as
    | (typeof rows)[number] & { report: Report }
    | undefined;
}

export type ReportResult = "created" | "exists" | "nothing_to_report" | AiErrorCode;

/** Creates last week's report once. Safe to call from several tabs. */
export async function createWeeklyReport(user: SessionUser, now = new Date()): Promise<ReportResult> {
  const db = getDb();
  const week = lastWeek(now, user.timezone);
  const data = await loadProgress(user.id);
  if (!wasActive(data, week, user.timezone)) return "nothing_to_report";

  const stats = {
    week: computeStats(data, week.end, user.timezone, 7),
    fourWeeks: computeStats(data, week.end, user.timezone),
  };
  const [claimed] = await db
    .insert(progressReports)
    .values({ userId: user.id, weekStart: week.start, stats, createdAt: now })
    .onConflictDoUpdate({
      target: [progressReports.userId, progressReports.weekStart],
      set: { stats, createdAt: now },
      // Only take over a report that never finished.
      setWhere: and(
        isNull(progressReports.report),
        lt(progressReports.createdAt, new Date(now.getTime() - 5 * 60_000)),
      ),
    })
    .returning({ id: progressReports.id });
  if (!claimed) return "exists";

  try {
    const [exercises, mistakes, speech] = await Promise.all([
      listExercises(user.id, user.currentLevel),
      recentMistakes(user.id, new Date(now.getTime() - 35 * 86_400_000)),
      loadSpeechProgress(user.id),
    ]);
    const top = new Set(stats.fourWeeks.topMistakes.slice(0, 3).map((m) => m.category));
    const input = {
      week_of: week.start,
      this_week: describe(stats.week),
      four_week_comparison: describe(stats.fourWeeks),
      skill_trends_in_writing: trends(stats.fourWeeks.skills),
      skill_trends_in_conversation: trends(stats.fourWeeks.conversation),
      mistakes: mistakes.filter((m) => top.has(m.category)).slice(0, 20),
      weak_sounds: speech.sounds,
      misspelled_in_dictation: speech.misspelled,
      exercises: exercises.map((e) => ({ slug: e.slug, title: e.title, skill: e.skill, done_before: e.done })),
    };
    const { data: report, usage } = await withUsage(user.id, "report", () =>
      askStructured({
        system: SYSTEM,
        user: `${explanationStyle(user.currentLevel)}\n\n${JSON.stringify(input, null, 1)}`,
        schema: reportSchema,
      }),
    );
    const slugs = new Set(exercises.map((e) => e.slug));
    const checked = { ...report, exercises: report.exercises.filter((e) => slugs.has(e.slug)).slice(0, 3) };
    await db
      .update(progressReports)
      .set({ report: checked, model: usage.model })
      .where(eq(progressReports.id, claimed.id));
    return "created";
  } catch (error) {
    // Remove the empty row, so the user can try again at once.
    await db.delete(progressReports).where(eq(progressReports.id, claimed.id));
    return toAiError(error).code;
  }
}

const trends = (skills: Stats["skills"]) =>
  Object.fromEntries(
    Object.entries(skills).map(([skill, s]) => [
      skill,
      {
        trend: s.trend,
        last_4_weeks: s.recent === null ? null : stepLabel(s.recent),
        previous_4_weeks: s.previous === null ? null : stepLabel(s.previous),
      },
    ]),
  );

function describe(stats: ReturnType<typeof computeStats>) {
  return {
    days: `${stats.from} to ${stats.until}`,
    writings: stats.writings,
    words_written: stats.wordsWritten,
    active_days: stats.activeDays,
    mistakes_per_100_words: stats.mistakesPer100Words,
    top_mistakes_per_100_words: stats.topMistakes.map((m) => ({
      ...m,
      category: CATEGORY_LABELS[m.category],
    })),
    exercise_scores_percent: stats.accuracy,
  };
}
