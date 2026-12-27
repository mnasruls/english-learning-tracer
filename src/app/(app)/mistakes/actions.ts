"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { toAiError } from "@/lib/ai/client";
import { requireUser } from "@/lib/auth/current-user";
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
