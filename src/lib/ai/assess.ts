import { and, eq, isNull, lt, or } from "drizzle-orm";
import { getDb } from "../../db";
import { assessments, attempts, exercises, mistakes } from "../../db/schema";
import { LEVEL_INFO, type Level } from "../levels";
import { STALE_MINUTES } from "./check-status";
import { bandToStep } from "./bands";
import { assessmentSchema, type Assessment } from "./assessment-schema";
import { askStructured, toAiError } from "./client";
import { locateMistakes } from "./mistakes";
import { ASSESSMENT_SYSTEM, explanationStyle, RUBRIC_VERSION } from "./rubric";
import { withUsage } from "./usage";

export type AssessInput = { level: Level; task: string; minWords: number; maxWords: number; text: string };

export function requestAssessment({ level, task, minWords, maxWords, text }: AssessInput) {
  return askStructured({
    system: ASSESSMENT_SYSTEM,
    schema: assessmentSchema,
    user: `Exercise level: ${LEVEL_INFO[level].label} (${LEVEL_INFO[level].cefr})
Task: ${task}
Length asked for: ${minWords}-${maxWords} words
${explanationStyle(level)}

<submission>
${text}
</submission>`,
  });
}

/**
 * Takes a writing that needs checking. Only one caller can win, so a double click
 * or two open tabs never pay for the same check twice.
 */
export async function claimAttempt(userId: number, attemptId: number) {
  const stale = new Date(Date.now() - STALE_MINUTES * 60_000);
  const [claimed] = await getDb()
    .update(attempts)
    .set({ status: "pending", checkStartedAt: new Date(), error: null })
    .where(
      and(
        eq(attempts.id, attemptId),
        eq(attempts.userId, userId),
        or(
          eq(attempts.status, "failed"),
          and(
            eq(attempts.status, "pending"),
            or(isNull(attempts.checkStartedAt), lt(attempts.checkStartedAt, stale)),
          ),
        ),
      ),
    )
    .returning({ id: attempts.id });
  return claimed !== undefined;
}

/** Runs the check for a claimed attempt. Never throws: problems are saved on the attempt. */
export async function assessAttempt(userId: number, attemptId: number) {
  const db = getDb();
  try {
    const [row] = await db
      .select({ answer: attempts.answer, level: exercises.level, content: exercises.content })
      .from(attempts)
      .innerJoin(exercises, eq(exercises.id, attempts.exerciseId))
      .where(and(eq(attempts.id, attemptId), eq(attempts.userId, userId)));
    if (row?.answer.kind !== "writing" || !("prompt" in row.content)) return;
    const { text } = row.answer;
    const { prompt, minWords, maxWords } = row.content;

    const { data, usage } = await withUsage(userId, "assessment", () =>
      requestAssessment({ level: row.level, task: prompt, minWords, maxWords, text }),
    );
    await db.transaction(async (tx) => {
      const [saved] = await tx
        .insert(assessments)
        .values({ attemptId, userId, ...assessmentColumns(data), ...usage })
        .onConflictDoNothing()
        .returning({ id: assessments.id });
      if (saved) {
        const rows = mistakeRows(text, data).map((m) => ({ ...m, userId, assessmentId: saved.id }));
        if (rows.length) await tx.insert(mistakes).values(rows);
      }
      await tx.update(attempts).set({ status: "done", error: null }).where(eq(attempts.id, attemptId));
    });
  } catch (error) {
    const { code } = toAiError(error);
    await db
      .update(attempts)
      .set({ status: "failed", error: code })
      .where(and(eq(attempts.id, attemptId), eq(attempts.status, "pending")));
  }
}

/** Conversations have no corrected text. */
export type AssessmentFeedback = Omit<Assessment, "mistakes" | "corrected_text"> & { corrected_text?: string };

export function assessmentColumns(data: AssessmentFeedback & Pick<Assessment, "mistakes">) {
  const { mistakes: _saved, ...feedback } = data;
  void _saved;
  return {
    grammar: bandToStep(data.grammar),
    vocabulary: bandToStep(data.vocabulary),
    clarity: bandToStep(data.clarity),
    task: bandToStep(data.task),
    feedback,
    rubricVersion: RUBRIC_VERSION,
  };
}

export function mistakeRows(text: string, data: Pick<Assessment, "mistakes">) {
  const real = data.mistakes.filter((m) => m.original.trim() !== m.correction.trim());
  return locateMistakes(text, real).map(({ original, correction, category, explanation }) => ({
    original,
    correction,
    category,
    explanation,
  }));
}
