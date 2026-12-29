import { and, asc, eq, isNull, max, sql } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "../../db";
import { assessments, attempts, conversations, exercises, messages, mistakes } from "../../db/schema";
import type { MistakeCategory } from "../ai/assessment-schema";
import type { Level } from "../levels";
import { countWords } from "../count-words";
import type { ProgressData } from "./stats";

export const loadProgress = cache(async (userId: number): Promise<ProgressData> => {
  const db = getDb();
  const [writings, all, talks] = await Promise.all([
    db
      .select({
        attemptId: attempts.id,
        date: attempts.submittedAt,
        title: exercises.title,
        answer: attempts.answer,
        wordCount: attempts.wordCount,
        isCheckpoint: exercises.isCheckpoint,
        model: assessments.model,
        rubricVersion: assessments.rubricVersion,
        grammar: assessments.grammar,
        vocabulary: assessments.vocabulary,
        clarity: assessments.clarity,
        task: assessments.task,
        categories: sql<MistakeCategory[]>`coalesce((
          select json_agg(${mistakes.category}) from ${mistakes}
          where ${mistakes.assessmentId} = ${assessments.id}), '[]'::json)`,
      })
      .from(assessments)
      .innerJoin(attempts, eq(attempts.id, assessments.attemptId))
      .innerJoin(exercises, eq(exercises.id, attempts.exerciseId))
      .where(and(eq(assessments.userId, userId), isNull(attempts.revises)))
      .orderBy(asc(attempts.submittedAt), asc(attempts.id)),
    db
      .select({
        date: attempts.submittedAt,
        skill: exercises.skill,
        score: attempts.score,
        title: exercises.title,
        isCheckpoint: exercises.isCheckpoint,
        wordCount: attempts.wordCount,
        revises: attempts.revises,
      })
      .from(attempts)
      .innerJoin(exercises, eq(exercises.id, attempts.exerciseId))
      .where(eq(attempts.userId, userId))
      .orderBy(asc(attempts.submittedAt), asc(attempts.id)),
    db
      .select({
        id: conversations.id,
        date: conversations.startedAt,
        title: conversations.title,
        said: sql<string | null>`(select string_agg(${messages.text}, ' ') from ${messages}
          where ${messages.conversationId} = ${conversations.id} and ${messages.role} = 'user')`,
        grammar: assessments.grammar,
        vocabulary: assessments.vocabulary,
        clarity: assessments.clarity,
        task: assessments.task,
        model: assessments.model,
        rubricVersion: assessments.rubricVersion,
      })
      .from(conversations)
      .leftJoin(assessments, eq(assessments.conversationId, conversations.id))
      .where(eq(conversations.userId, userId))
      .orderBy(asc(conversations.id)),
  ]);
  const started = talks.filter((t) => t.said !== null);
  return {
    writings: writings.map(({ answer, wordCount, ...w }) => ({
      ...w,
      wordCount: wordCount ?? 0,
      text: answer.kind === "writing" ? answer.text : "",
    })),
    scored: all.flatMap(({ date, skill, score, title, isCheckpoint }) =>
      score === null ? [] : [{ date, skill, score, title, isCheckpoint }],
    ),
    conversations: started.flatMap(({ said: _said, grammar, vocabulary, clarity, task, model, rubricVersion, ...t }) => {
      void _said;
      if (!grammar || !vocabulary || !clarity || !task || !model || !rubricVersion) return [];
      return [{ ...t, grammar, vocabulary, clarity, task, model, rubricVersion }];
    }),
    activity: [
      // A rewrite is work, but its words were already counted once.
      ...all.map(({ date, wordCount, revises }) => ({ date, words: revises ? 0 : (wordCount ?? 0) })),
      ...started.map(({ date, said }) => ({ date, words: countWords(said ?? "") })),
    ],
  };
});

/** The checkpoint this user did longest ago, or never. */
export async function nextCheckpoint(userId: number, level: Level, type: "writing" | "read_aloud" = "writing") {
  const last = max(attempts.submittedAt);
  const [row] = await getDb()
    .select({ slug: exercises.slug, title: exercises.title, last })
    .from(exercises)
    .leftJoin(
      attempts,
      and(eq(attempts.exerciseId, exercises.id), eq(attempts.userId, userId), isNull(attempts.revises)),
    )
    .where(
      and(
        eq(exercises.level, level),
        eq(exercises.type, type),
        eq(exercises.isCheckpoint, true),
        eq(exercises.isActive, true),
      ),
    )
    .groupBy(exercises.id)
    .orderBy(sql`${last} asc nulls first`, asc(exercises.id))
    .limit(1);
  return row;
}

/** Real mistakes from one period, newest first, for the weekly report. */
export async function recentMistakes(userId: number, from: Date) {
  return getDb()
    .select({
      category: mistakes.category,
      original: mistakes.original,
      correction: mistakes.correction,
    })
    .from(mistakes)
    .innerJoin(assessments, eq(assessments.id, mistakes.assessmentId))
    .innerJoin(attempts, eq(attempts.id, assessments.attemptId))
    .where(
      and(
        eq(mistakes.userId, userId),
        isNull(attempts.revises),
        sql`${assessments.createdAt} >= ${from.toISOString()}`,
      ),
    )
    .orderBy(sql`${mistakes.id} desc`)
    .limit(100);
}
