"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ExplainState } from "@/components/explain-button";
import { toAiError } from "@/lib/ai/client";
import { requireUser } from "@/lib/auth/current-user";
import { explainAnswer } from "@/lib/explain/explain";
import { EXPLAIN_LANGUAGES, type ExplainLanguage } from "@/lib/explain/explain-schema";
import { createQuiz, getQuiz, reportQuestion, submitQuiz } from "@/lib/mistake-quiz/quiz";

export async function createQuizAction(): Promise<{ error?: string }> {
  const user = await requireUser();
  let id: number | undefined;
  try {
    id = await createQuiz(user);
  } catch (error) {
    return { error: toAiError(error).message };
  }
  if (!id) return { error: "There are not enough mistakes yet. Write a little more first." };
  redirect(`/mistakes/${id}`);
}

export async function submitQuizAction(id: number, _previous: { error?: string }, form: FormData) {
  const user = await requireUser();
  const quiz = await getQuiz(user.id, id);
  if (!quiz) return { error: "This quiz does not exist." };
  await submitQuiz(user.id, id, quiz.questions.map((_, i) => form.get(`q${i}`)?.toString() ?? null));
  revalidatePath(`/mistakes/${id}`);
  return {};
}

export async function reportAction(id: number, question: number) {
  const user = await requireUser();
  await reportQuestion(user.id, id, question);
  revalidatePath(`/mistakes/${id}`);
}

export async function explainAction(id: number, question: number, language: ExplainLanguage): Promise<ExplainState> {
  const user = await requireUser();
  const item = (await getQuiz(user.id, id))?.result?.[question];
  if (!item || !EXPLAIN_LANGUAGES.includes(language)) return { error: "This page is out of date. Reload it." };
  try {
    return { explanation: await explainAnswer(user.id, { item, level: user.currentLevel }, language) };
  } catch (error) {
    return { error: toAiError(error).message };
  }
}
