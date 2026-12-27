"use server";

import { revalidatePath } from "next/cache";
import type { Grade } from "ts-fsrs";
import { requireUser } from "@/lib/auth/current-user";
import { getExercise } from "@/lib/exercises/queries";
import { addWord, deleteWord, findSentence, GRADES, reviewWord, wordSchema } from "@/lib/words/review";

export type WordState = { error?: string; saved?: string };

export async function saveWord(_previous: WordState, form: FormData): Promise<WordState> {
  const user = await requireUser();
  const input = wordSchema.safeParse({
    word: form.get("word") ?? "",
    meaning: form.get("meaning") ?? "",
    example: form.get("example") ?? "",
  });
  if (!input.success) return { error: input.error.issues[0]?.message };
  const slug = form.get("slug");
  if (!input.data.example && typeof slug === "string") {
    const exercise = await getExercise(slug);
    if (exercise?.type === "reading") input.data.example = findSentence(exercise.content.text, input.data.word).slice(0, 500);
  }
  if (!(await addWord(user.id, input.data))) return { error: `“${input.data.word}” is already in your list.` };
  revalidatePath("/words");
  return { saved: input.data.word };
}

export async function gradeWord(wordId: number, due: string, grade: number) {
  const user = await requireUser();
  if (!GRADES.some((g) => g.grade === grade)) return;
  await reviewWord(user.id, wordId, grade as Grade, new Date(due));
  revalidatePath("/words/review");
}

export async function removeWord(wordId: number) {
  const user = await requireUser();
  await deleteWord(user.id, wordId);
  revalidatePath("/words");
}
