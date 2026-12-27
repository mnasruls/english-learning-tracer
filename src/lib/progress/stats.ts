import type { MistakeCategory, SkillBand } from "../ai/assessment-schema";
import { SKILL_BANDS } from "../ai/assessment-schema";
import type { Skill } from "../exercises/types";
import type { Level } from "../levels";
import { addDays, dayKey } from "./time";

export const PERIOD_DAYS = 28;
/** Below this many writings in a period, any trend would be a guess. */
export const MIN_WRITINGS = 3;
/** The AI score varies a little by itself, so smaller changes are not called progress. */
export const MIN_CHANGE = 1;
export const CHECKPOINT_DAYS = 28;

export type Writing = Record<SkillBand, number> & {
  attemptId: number;
  date: Date;
  title: string;
  text: string;
  wordCount: number;
  isCheckpoint: boolean;
  model: string;
  rubricVersion: number;
  categories: MistakeCategory[];
};
export type Talk = Record<SkillBand, number> &
  Pick<Writing, "date" | "title" | "model" | "rubricVersion"> & { id: number };
export type ProgressData = {
  writings: Writing[];
  /** Kept apart from writing: people make different mistakes when they talk. */
  conversations: Talk[];
  scored: { date: Date; skill: Skill; score: number; title: string; isCheckpoint: boolean }[];
  activity: { date: Date; words: number }[];
};

export type Trend = "improving" | "steady" | "declining" | "not_enough_data";
export type Comparison = { recent: number | null; previous: number | null };

const average = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
const round = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);

export function trendOf(recent: number[], previous: number[]): Trend {
  if (recent.length < MIN_WRITINGS || previous.length < MIN_WRITINGS) return "not_enough_data";
  const change = average(recent)! - average(previous)!;
  if (change >= MIN_CHANGE) return "improving";
  if (change <= -MIN_CHANGE) return "declining";
  return "steady";
}

/** Scores from different models or rubrics cannot be compared, so only the newest kind is used. */
export function comparable<T extends Pick<Writing, "model" | "rubricVersion">>(writings: T[]) {
  const latest = writings.at(-1);
  return writings.filter((w) => w.model === latest?.model && w.rubricVersion === latest?.rubricVersion);
}

const per100 = (mistakes: number, writings: Writing[]) => {
  const words = writings.reduce((n, w) => n + w.wordCount, 0);
  return words ? (mistakes / words) * 100 : null;
};

/** Compares two periods of equal length. `until` is the last day that counts. */
export function computeStats(data: ProgressData, until: string, timeZone: string, days = PERIOD_DAYS) {
  const recentFrom = addDays(until, 1 - days);
  const previousFrom = addDays(recentFrom, -days);
  const split = <T extends { date: Date }>(items: T[]) => {
    const recent: T[] = [];
    const previous: T[] = [];
    for (const item of items) {
      const day = dayKey(item.date, timeZone);
      if (day > until) continue;
      if (day >= recentFrom) recent.push(item);
      else if (day >= previousFrom) previous.push(item);
    }
    return { recent, previous };
  };

  const talks = split(comparable(data.conversations));
  const all = split(data.writings);
  const scores = split(comparable(data.writings));
  const skills = Object.fromEntries(
    SKILL_BANDS.map((skill) => {
      const recent = scores.recent.map((w) => w[skill]);
      const previous = scores.previous.map((w) => w[skill]);
      return [
        skill,
        { recent: round(average(recent)), previous: round(average(previous)), trend: trendOf(recent, previous) },
      ];
    }),
  ) as Record<SkillBand, Comparison & { trend: Trend }>;

  const count = (writings: Writing[]) => {
    const counts = new Map<MistakeCategory, number>();
    for (const category of writings.flatMap((w) => w.categories)) {
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    return counts;
  };
  const [recentCounts, previousCounts] = [count(all.recent), count(all.previous)];
  const total = (counts: Map<unknown, number>) => [...counts.values()].reduce((a, b) => a + b, 0);
  const topMistakes = [...recentCounts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([category, n]) => ({
      category,
      count: n,
      recent: round(per100(n, all.recent)),
      previous: round(per100(previousCounts.get(category) ?? 0, all.previous)),
    }));

  const quizzes = split(data.scored);
  const quizSkills = [...new Set(data.scored.map((s) => s.skill))];
  const activity = split(data.activity).recent;

  return {
    from: recentFrom,
    until,
    writings: { recent: all.recent.length, previous: all.previous.length },
    skills,
    mistakesPer100Words: {
      recent: round(per100(total(recentCounts), all.recent)),
      previous: round(per100(total(previousCounts), all.previous)),
    },
    topMistakes,
    conversation: Object.fromEntries(
      SKILL_BANDS.map((skill) => {
        const [recent, previous] = [talks.recent.map((t) => t[skill]), talks.previous.map((t) => t[skill])];
        return [
          skill,
          { recent: round(average(recent)), previous: round(average(previous)), trend: trendOf(recent, previous) },
        ];
      }),
    ) as Record<SkillBand, Comparison & { trend: Trend }>,
    accuracy: quizSkills.map((skill) => ({
      skill,
      recent: round(average(quizzes.recent.filter((s) => s.skill === skill).map((s) => s.score))),
      previous: round(average(quizzes.previous.filter((s) => s.skill === skill).map((s) => s.score))),
    })),
    activeDays: new Set(activity.map((a) => dayKey(a.date, timeZone))).size,
    wordsWritten: activity.reduce((n, a) => n + a.words, 0),
  };
}
export type Stats = ReturnType<typeof computeStats>;

/** Lowest average step (1-18) for moving up: B1 low and C1 low. */
const NEXT_LEVEL: Partial<Record<Level, { level: Level; step: number }>> = {
  beginner: { level: "intermediate", step: 7 },
  intermediate: { level: "advanced", step: 13 },
};

export function suggestNextLevel(current: Level, writings: Writing[]): Level | undefined {
  const next = NEXT_LEVEL[current];
  const last = comparable(writings).filter((w) => w.isCheckpoint).slice(-2);
  if (!next || last.length < 2) return undefined;
  const reached = last.every((w) => average(SKILL_BANDS.map((s) => w[s]))! >= next.step);
  return reached ? next.level : undefined;
}

export function checkpointDue(writings: Writing[], today: string, timeZone: string) {
  return isDue(writings.filter((w) => w.isCheckpoint).at(-1)?.date, today, timeZone);
}

export const isDue = (last: Date | null | undefined, today: string, timeZone: string) =>
  !last || addDays(dayKey(last, timeZone), CHECKPOINT_DAYS) <= today;
