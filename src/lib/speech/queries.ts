import { and, eq, gt, inArray } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "../../db";
import { attempts, exercises, pronunciationResults } from "../../db/schema";
import { spellingMistakes } from "./dictation";
import { weakestSounds } from "./pronunciation";

/** Weak sounds and misspelled words of the last 4 weeks. */
export const loadSpeechProgress = cache(async (userId: number) => {
  const db = getDb();
  const since = new Date(Date.now() - 28 * 86_400_000);
  const [spoken, written] = await Promise.all([
    db
      .select({ details: pronunciationResults.details })
      .from(pronunciationResults)
      .where(and(eq(pronunciationResults.userId, userId), gt(pronunciationResults.createdAt, since))),
    db
      .select({ answer: attempts.answer })
      .from(attempts)
      .innerJoin(exercises, eq(exercises.id, attempts.exerciseId))
      .where(
        and(eq(attempts.userId, userId), eq(exercises.type, "dictation"), gt(attempts.submittedAt, since)),
      ),
  ]);
  const sounds = weakestSounds(spoken.flatMap((s) => s.details));
  const misspelled = new Map<string, { typed: string; count: number }>();
  for (const { answer } of written) {
    if (answer.kind !== "dictation") continue;
    for (const { expected, typed } of spellingMistakes(answer.result)) {
      misspelled.set(expected, { typed, count: (misspelled.get(expected)?.count ?? 0) + 1 });
    }
  }
  return {
    sounds,
    misspelled: [...misspelled]
      .map(([word, m]) => ({ word, ...m }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
  };
});

/** The exercise that trains each sound, if there is one. */
export async function soundExercises(sounds: string[]) {
  const found = new Map<string, { slug: string; title: string }>();
  if (!sounds.length) return found;
  const rows = await getDb()
    .select({ slug: exercises.slug, title: exercises.title, content: exercises.content })
    .from(exercises)
    .where(and(inArray(exercises.type, ["similar_sounds"]), eq(exercises.isActive, true)));
  for (const { slug, title, content } of rows) {
    if (!("sounds" in content)) continue;
    for (const sound of content.sounds) {
      if (sounds.includes(sound) && !found.has(sound)) found.set(sound, { slug, title });
    }
  }
  return found;
}
