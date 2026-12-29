import { and, eq, gt, isNull, lte } from "drizzle-orm";
import { getDb } from "../../db";
import { assessments, attempts, exercises, wordReviews, words } from "../../db/schema";
import { SKILL_LABELS, type Skill } from "../exercises/types";
import { lessonsOf } from "../lessons";
import type { Level } from "../levels";
import { addDays, dayKey } from "../progress/time";
import { speechConfigured } from "../speech/azure";

/** Below this average, a skill needs work before anything else. */
const WEAK = 70;
/** A skill that was not practised for this long comes back. */
const REST_DAYS = 14;
/** Only the latest scores count, so the plan moves on when a skill gets better. */
const LATEST = 5;
/** When two skills are equal, take the one that lessons cover least. */
const ORDER: Skill[] = ["reading", "listening", "speaking", "writing", "vocabulary", "grammar"];

export type PlanExercise = { slug: string; title: string; skill: Skill; isCheckpoint: boolean };
export type PlanAttempt = { slug: string; day: string; score: number | null };
export type PlanLesson = { slug: string; title: string; practice: string[] };
export type PlanItem = { key: "words" | "exercise" | "lesson"; href: string; title: string; detail: string; done: boolean };

const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** Chooses the skill that needs practice most, and says why. `past` is ordered from old to new. */
export function chooseSkill(past: (PlanAttempt & { skill: Skill })[], skills: Skill[], today: string) {
  const facts = ORDER.filter((s) => skills.includes(s)).map((skill) => {
    const mine = past.filter((a) => a.skill === skill);
    const scores = mine.flatMap((a) => a.score ?? []).slice(-LATEST);
    return { skill, last: mine.at(-1)?.day ?? "", mean: scores.length ? average(scores) : undefined, n: scores.length };
  });
  const name = (skill: Skill) => SKILL_LABELS[skill].toLowerCase();
  const lowest = facts
    .filter((f) => f.mean !== undefined)
    .sort((a, b) => a.mean! - b.mean!);

  // One bad result can be bad luck.
  const weak = lowest.find((f) => f.n >= 2 && f.mean! < WEAK);
  if (weak) {
    const why = weak.skill === "writing" ? "your latest texts are below this level" : `${Math.round(weak.mean!)}% lately`;
    return { skill: weak.skill, reason: `Your weakest skill is ${name(weak.skill)}: ${why}` };
  }
  const rested = facts
    .filter((f) => f.last <= addDays(today, -REST_DAYS))
    .sort((a, b) => a.last.localeCompare(b.last))[0];
  if (rested) {
    const when = rested.last ? "for two weeks" : "at this level yet";
    return { skill: rested.skill, reason: `You have not practised ${name(rested.skill)} ${when}` };
  }
  if (lowest[0]) return { skill: lowest[0].skill, reason: `More ${name(lowest[0].skill)}: your lowest result lately` };
  return facts[0] && { skill: facts[0].skill, reason: `Keep practising ${name(facts[0].skill)}` };
}

type Input = {
  today: string;
  exercises: PlanExercise[];
  /** From old to new. */
  attempts: PlanAttempt[];
  lessons: PlanLesson[];
  words: { due: number; reviewedToday: number };
};

/**
 * Chooses from what was known before today, so the plan stays the same all day
 * and finished items can be ticked off.
 */
export function buildPlan({ today, exercises, attempts, lessons, words }: Input): PlanItem[] {
  const bySlug = new Map(exercises.map((e) => [e.slug, e]));
  const known = attempts.flatMap((a) => {
    const exercise = bySlug.get(a.slug);
    return exercise ? [{ ...a, skill: exercise.skill }] : [];
  });
  const past = known.filter((a) => a.day < today);
  const doneBefore = new Set(past.map((a) => a.slug));
  const doneToday = new Set(known.filter((a) => a.day === today).map((a) => a.slug));
  const plan: PlanItem[] = [];

  if (words.due || words.reviewedToday) {
    plan.push({
      key: "words",
      href: words.due ? "/words/review" : "/words",
      title: words.due ? `Review ${words.due} ${words.due === 1 ? "word" : "words"}` : "Review your words",
      detail: "Just before you would forget them",
      done: words.due === 0,
    });
  }

  const lesson = lessons.find((l) => l.practice.some((slug) => bySlug.has(slug) && !doneBefore.has(slug)));
  // Checkpoints have their own place on the home page.
  const normal = exercises.filter((e) => !e.isCheckpoint);
  const choice = chooseSkill(past, [...new Set(normal.map((e) => e.skill))], today);
  if (choice) {
    const list = normal.filter((e) => e.skill === choice.skill);
    const isNew = (e: PlanExercise) => !doneBefore.has(e.slug);
    const best = (e: PlanExercise) => Math.max(-1, ...past.filter((a) => a.slug === e.slug).map((a) => a.score ?? 0));
    const lastTry = (e: PlanExercise) => past.findLastIndex((a) => a.slug === e.slug);
    const exercise =
      list.find((e) => isNew(e) && !lesson?.practice.includes(e.slug)) ??
      list.find(isNew) ??
      [...list].sort((a, b) => best(a) - best(b) || lastTry(a) - lastTry(b))[0]!;
    plan.push({
      key: "exercise",
      href: `/exercises/${exercise.slug}`,
      title: `${SKILL_LABELS[exercise.skill]}: ${exercise.title}`,
      detail: choice.reason,
      done: doneToday.has(exercise.slug),
    });
  }

  if (lesson) {
    plan.push({
      key: "lesson",
      href: `/lessons/${lesson.slug}`,
      title: `Lesson: ${lesson.title}`,
      detail: "Read it, then do one of its exercises",
      done: lesson.practice.some((slug) => doneToday.has(slug)),
    });
  }
  return plan;
}

/** The lowest writing step (1-18) that belongs to each level: A2, B1, C1 and B2, all low. */
const LEVEL_START: Record<Level, number> = { beginner: 4, intermediate: 7, advanced: 13, professional: 10 };
/** Puts a writing next to quiz percentages: just reaching the level gives the `WEAK` limit. */
export const writingScore = (level: Level, step: number) => Math.min(100, (step / LEVEL_START[level]) * WEAK);

type Person = { id: number; currentLevel: Level; timezone: string };

export async function loadPlan(user: Person, now = new Date()) {
  const db = getDb();
  const today = dayKey(now, user.timezone);
  const [list, tries, due, reviews] = await Promise.all([
    db
      .select({
        slug: exercises.slug,
        title: exercises.title,
        skill: exercises.skill,
        isCheckpoint: exercises.isCheckpoint,
      })
      .from(exercises)
      .where(and(eq(exercises.level, user.currentLevel), eq(exercises.isActive, true)))
      .orderBy(exercises.id),
    db
      .select({
        slug: exercises.slug,
        date: attempts.submittedAt,
        score: attempts.score,
        grammar: assessments.grammar,
        vocabulary: assessments.vocabulary,
        clarity: assessments.clarity,
        task: assessments.task,
      })
      .from(attempts)
      .innerJoin(exercises, eq(exercises.id, attempts.exerciseId))
      .leftJoin(assessments, eq(assessments.attemptId, attempts.id))
      .where(and(eq(attempts.userId, user.id), eq(exercises.level, user.currentLevel), isNull(attempts.revises)))
      .orderBy(attempts.submittedAt, attempts.id),
    db.select({ id: words.id }).from(words).where(and(eq(words.userId, user.id), lte(words.due, now))),
    db
      .select({ wordId: wordReviews.wordId, date: wordReviews.createdAt })
      .from(wordReviews)
      .where(and(eq(wordReviews.userId, user.id), gt(wordReviews.createdAt, new Date(now.getTime() - 2 * 86_400_000)))),
  ]);
  const reviewed = reviews.filter((r) => dayKey(r.date, user.timezone) === today);
  // A hard word comes back after some minutes. It was still reviewed today.
  const reviewedIds = new Set(reviewed.map((r) => r.wordId));
  return buildPlan({
    today,
    // Without Azure Speech nobody can finish a speaking exercise.
    exercises: speechConfigured() ? list : list.filter((e) => e.skill !== "speaking"),
    attempts: tries.map(({ slug, date, score, grammar, vocabulary, clarity, task }) => ({
      slug,
      day: dayKey(date, user.timezone),
      score:
        grammar && vocabulary && clarity && task
          ? writingScore(user.currentLevel, average([grammar, vocabulary, clarity, task]))
          : score,
    })),
    lessons: lessonsOf(user.currentLevel),
    words: { due: due.filter((w) => !reviewedIds.has(w.id)).length, reviewedToday: reviewed.length },
  });
}
