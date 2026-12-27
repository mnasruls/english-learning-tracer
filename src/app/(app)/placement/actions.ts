"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { suggestLevel, type BandScores } from "@/lib/exercises/placement";
import { placementBands } from "@/lib/exercises/placement-data";
import { gradeQuiz } from "@/lib/exercises/quiz";

export async function submitPlacement(_previous: { error?: string }, form: FormData): Promise<{ error?: string }> {
  await requireUser();
  const scores = {} as BandScores;
  let n = 0;
  for (const { band, questions } of placementBands) {
    const choices = questions.map(() => form.get(`q${n++}`)?.toString() ?? null);
    scores[band] = gradeQuiz(questions, choices).correct;
  }
  const correct = Object.values(scores).reduce((a, b) => a + b, 0);
  redirect(`/placement?level=${suggestLevel(scores)}&correct=${correct}`);
}
