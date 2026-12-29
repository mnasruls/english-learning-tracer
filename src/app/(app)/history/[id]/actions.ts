"use server";

import { revalidatePath } from "next/cache";
import { toAiError } from "@/lib/ai/client";
import { requireUser } from "@/lib/auth/current-user";
import type { ExplainState } from "@/components/explain-button";
import { getAttempt } from "@/lib/exercises/queries";
import { explainAnswer } from "@/lib/explain/explain";
import { EXPLAIN_LANGUAGES, type ExplainLanguage } from "@/lib/explain/explain-schema";
import { createTips } from "@/lib/speech/tips";

export async function getTips(attemptId: number): Promise<{ error?: string }> {
  const user = await requireUser();
  try {
    await createTips(user, attemptId);
  } catch (error) {
    return { error: toAiError(error).message };
  }
  revalidatePath(`/history/${attemptId}`);
  return {};
}

export async function explainAction(
  attemptId: number,
  question: number,
  language: ExplainLanguage,
): Promise<ExplainState> {
  const user = await requireUser();
  const row = await getAttempt(user.id, attemptId);
  const item = row?.attempt.answer.kind === "quiz" ? row.attempt.answer.result[question] : undefined;
  if (!row || !item || !EXPLAIN_LANGUAGES.includes(language)) return { error: "This page is out of date. Reload it." };
  const { content, level } = row.exercise;
  try {
    return {
      explanation: await explainAnswer(
        user.id,
        { item, level, passage: "text" in content ? content.text : undefined },
        language,
      ),
    };
  } catch (error) {
    return { error: toAiError(error).message };
  }
}
