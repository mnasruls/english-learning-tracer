"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { assessAttempt, claimAttempt } from "@/lib/ai/assess";
import { requireUser } from "@/lib/auth/current-user";
import { getAttempt, getExercise, saveAttempt } from "@/lib/exercises/queries";
import { gradeQuiz } from "@/lib/exercises/quiz";
import { gradeDictation } from "@/lib/speech/dictation";
import { spokenItemSchema, type SpokenItem } from "@/lib/speech/pronunciation";
import { saveSpeaking } from "@/lib/speech/save";
import { countWords, MAX_WORDS } from "@/lib/count-words";

export type SubmitState = { error?: string };

export async function submitQuiz(slug: string, _previous: SubmitState, form: FormData): Promise<SubmitState> {
  const user = await requireUser();
  const exercise = await getExercise(slug);
  const submissionId = z.uuid().safeParse(form.get("submissionId"));
  if (!submissionId.success || !exercise || !("questions" in exercise.content)) {
    return { error: "This form is out of date. Reload the page." };
  }
  const { questions } = exercise.content;
  const choices = questions.map((_, i) => form.get(`q${i}`)?.toString() ?? null);
  const { result, score } = gradeQuiz(questions, choices);
  const { attempt } = await saveAttempt({
    userId: user.id,
    exerciseId: exercise.id,
    submissionId: submissionId.data,
    answer: { kind: "quiz", result },
    score,
  });
  redirect(`/history/${attempt.id}`);
}

export async function submitWriting(slug: string, _previous: SubmitState, form: FormData): Promise<SubmitState> {
  const user = await requireUser();
  const exercise = await getExercise(slug);
  const submissionId = z.uuid().safeParse(form.get("submissionId"));
  if (!submissionId.success || exercise?.type !== "writing") {
    return { error: "This form is out of date. Copy your text and reload the page." };
  }
  const { text, wordCount, error } = readText(form);
  if (error) return { error };
  const { attempt } = await saveAttempt({
    userId: user.id,
    exerciseId: exercise.id,
    submissionId: submissionId.data,
    answer: { kind: "writing", text },
    wordCount,
    status: "pending",
  });
  await startCheck(user.id, attempt.id);
  redirect(`/history/${attempt.id}`);
}

function readText(form: FormData) {
  const text = String(form.get("text") ?? "").replace(/\r\n/g, "\n").trim();
  const wordCount = countWords(text);
  let error: string | undefined;
  if (wordCount < 10) error = "Write at least 10 words.";
  else if (wordCount > MAX_WORDS || text.length > MAX_WORDS * 12) {
    error = `Your text is too long. The limit is ${MAX_WORDS} words.`;
  }
  return { text, wordCount, error };
}

/** Saves a better version of an earlier text. */
export async function submitRewrite(attemptId: number, _previous: SubmitState, form: FormData): Promise<SubmitState> {
  const user = await requireUser();
  const row = await getAttempt(user.id, attemptId);
  const submissionId = z.uuid().safeParse(form.get("submissionId"));
  if (!submissionId.success || row?.attempt.answer.kind !== "writing") {
    return { error: "This form is out of date. Copy your text and reload the page." };
  }
  const { text, wordCount, error } = readText(form);
  if (error) return { error };
  if (text === row.attempt.answer.text) return { error: "This is still the same text. Change something first." };
  const { attempt } = await saveAttempt({
    userId: user.id,
    exerciseId: row.exercise.id,
    submissionId: submissionId.data,
    revises: row.attempt.id,
    answer: { kind: "writing", text },
    wordCount,
    status: "pending",
  });
  await startCheck(user.id, attempt.id);
  redirect(`/history/${attempt.id}`);
}

/** Runs the AI after the response is sent, so closing the page does not stop it. */
async function startCheck(userId: number, attemptId: number) {
  if (await claimAttempt(userId, attemptId)) after(() => assessAttempt(userId, attemptId));
}

export async function retryCheck(attemptId: number) {
  const user = await requireUser();
  await startCheck(user.id, attemptId);
  redirect(`/history/${attemptId}`);
}

export async function submitDictation(
  slug: string,
  _previous: SubmitState,
  form: FormData,
): Promise<SubmitState> {
  const user = await requireUser();
  const exercise = await getExercise(slug);
  const submissionId = z.uuid().safeParse(form.get("submissionId"));
  if (!submissionId.success || exercise?.type !== "dictation") {
    return { error: "This form is out of date. Reload the page." };
  }
  const { items } = exercise.content;
  const answers = items.map((_, i) => String(form.get(`a${i}`) ?? "").trim());
  if (answers.every((a) => !a)) return { error: "Type at least one sentence." };
  const { result, score } = gradeDictation(items, answers);
  const { attempt } = await saveAttempt({
    userId: user.id,
    exerciseId: exercise.id,
    submissionId: submissionId.data,
    answer: { kind: "dictation", result },
    score,
  });
  redirect(`/history/${attempt.id}`);
}

export async function submitSpeaking(
  slug: string,
  submissionId: string,
  results: (SpokenItem | null)[],
): Promise<SubmitState> {
  const user = await requireUser();
  const exercise = await getExercise(slug);
  const input = z
    .object({ submissionId: z.uuid(), results: z.array(spokenItemSchema.nullable()).max(8) })
    .safeParse({ submissionId, results });
  const speaking = exercise?.type === "read_aloud" || exercise?.type === "similar_sounds";
  if (!input.success || !speaking || input.data.results.every((r) => !r)) {
    return { error: "The recordings could not be saved. Record again." };
  }
  const id = await saveSpeaking(user.id, exercise, input.data.submissionId, input.data.results);
  redirect(`/history/${id}`);
}
