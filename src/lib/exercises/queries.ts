import { and, asc, desc, eq, inArray, isNotNull, lt, max } from "drizzle-orm";
import { getDb } from "../../db";
import { attempts, exercises, type AttemptAnswer } from "../../db/schema";
import type { Level } from "../levels";
import type { ExerciseFile, Skill } from "./types";

export type Exercise = ExerciseFile & { id: number; level: Level; skill: Skill };

export async function listExercises(userId: number, level: Level) {
  const db = getDb();
  const mine = db
    .select({ exerciseId: attempts.exerciseId, best: max(attempts.score).as("best") })
    .from(attempts)
    .where(eq(attempts.userId, userId))
    .groupBy(attempts.exerciseId)
    .as("mine");
  return db
    .select({
      slug: exercises.slug,
      title: exercises.title,
      skill: exercises.skill,
      type: exercises.type,
      isCheckpoint: exercises.isCheckpoint,
      done: isNotNull(mine.exerciseId).mapWith(Boolean),
      best: mine.best,
    })
    .from(exercises)
    .leftJoin(mine, eq(mine.exerciseId, exercises.id))
    .where(and(eq(exercises.level, level), eq(exercises.isActive, true)))
    .orderBy(asc(exercises.id));
}

export async function getExercise(slug: string) {
  const [row] = await getDb()
    .select()
    .from(exercises)
    .where(and(eq(exercises.slug, slug), eq(exercises.isActive, true)));
  return row as Exercise | undefined;
}

export type NewAttempt = {
  userId: number;
  exerciseId: number;
  submissionId: string;
  revises?: number;
  answer: AttemptAnswer;
  score?: number;
  wordCount?: number;
  status?: "pending" | "done";
};

/** Returns the existing attempt when the same form was already sent. */
export async function saveAttempt(values: NewAttempt) {
  const db = getDb();
  const [created] = await db.insert(attempts).values(values).onConflictDoNothing().returning();
  if (created) return { attempt: created, isNew: true };
  const [attempt] = await db
    .select()
    .from(attempts)
    .where(and(eq(attempts.userId, values.userId), eq(attempts.submissionId, values.submissionId)));
  if (!attempt) throw new Error("Attempt was not saved");
  return { attempt, isNew: false };
}

export const PAGE_SIZE = 30;

export async function listAttempts(
  userId: number,
  filter: { level?: Level; skill?: Skill; before?: number } = {},
) {
  return getDb()
    .select({
      id: attempts.id,
      score: attempts.score,
      wordCount: attempts.wordCount,
      status: attempts.status,
      submittedAt: attempts.submittedAt,
      revises: attempts.revises,
      title: exercises.title,
      level: exercises.level,
      skill: exercises.skill,
    })
    .from(attempts)
    .innerJoin(exercises, eq(exercises.id, attempts.exerciseId))
    .where(
      and(
        eq(attempts.userId, userId),
        filter.level && eq(exercises.level, filter.level),
        filter.skill && eq(exercises.skill, filter.skill),
        filter.before ? lt(attempts.id, filter.before) : undefined,
      ),
    )
    .orderBy(desc(attempts.id))
    .limit(PAGE_SIZE);
}

/** Always filtered by user, so nobody can open another person's work. */
export async function getAttempt(userId: number, id: number) {
  if (!Number.isInteger(id) || id < 1 || id > 2 ** 31 - 1) return undefined;
  const [row] = await getDb()
    .select({ attempt: attempts, exercise: exercises })
    .from(attempts)
    .innerJoin(exercises, eq(exercises.id, attempts.exerciseId))
    .where(and(eq(attempts.id, id), eq(attempts.userId, userId)));
  return row;
}

/** Later versions of a text, oldest first. */
export async function listRewrites(userId: number, attemptId: number) {
  return getDb()
    .select({ id: attempts.id, submittedAt: attempts.submittedAt })
    .from(attempts)
    .where(and(eq(attempts.userId, userId), eq(attempts.revises, attemptId)))
    .orderBy(asc(attempts.id));
}

/** Titles of exercises that still exist. */
export async function exerciseTitles(slugs: string[]) {
  if (!slugs.length) return new Map<string, string>();
  const rows = await getDb()
    .select({ slug: exercises.slug, title: exercises.title })
    .from(exercises)
    .where(and(inArray(exercises.slug, slugs), eq(exercises.isActive, true)));
  return new Map(rows.map((r) => [r.slug, r.title]));
}
