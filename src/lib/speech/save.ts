import { getDb } from "../../db";
import { pronunciationResults } from "../../db/schema";
import { saveAttempt, type Exercise } from "../exercises/queries";
import { averageScores, overallScore, type SpokenItem } from "./pronunciation";

export async function saveSpeaking(
  userId: number,
  exercise: Exercise,
  submissionId: string,
  results: (SpokenItem | null)[],
) {
  if (!("items" in exercise.content)) throw new Error("Not a speaking exercise");
  // The sentence comes from the exercise, not from the browser.
  const details = exercise.content.items.flatMap((text, i) => (results[i] ? [{ ...results[i], text }] : []));
  if (!details.length) throw new Error("Nothing was recorded");
  const scores = averageScores(details);
  const { attempt } = await saveAttempt({
    userId,
    exerciseId: exercise.id,
    submissionId,
    answer: { kind: "speaking" },
    score: overallScore(scores),
  });
  await getDb()
    .insert(pronunciationResults)
    .values({ userId, attemptId: attempt.id, ...scores, details })
    .onConflictDoNothing();
  return attempt.id;
}
