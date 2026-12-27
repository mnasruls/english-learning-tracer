import { and, eq } from "drizzle-orm";
import { getDb } from "../../db";
import { pronunciationResults } from "../../db/schema";
import { askStructured } from "../ai/client";
import { explanationStyle, HONESTY_RULES } from "../ai/rubric";
import { withUsage } from "../ai/usage";
import type { SessionUser } from "../auth/sessions";
import { wordStatus, type SpokenItem } from "./pronunciation";
import { tipsSchema } from "./tips-schema";

const SYSTEM = `You give pronunciation advice to a learner of English. The target is clear US English. An accent is fine; the goal is that people understand.

You cannot hear the recording. Another service scored every sound from 0 to 100, and you receive only the weak words.
- Use only these words and sounds. Never invent a score or another problem.
- Give one or two tips about the sounds that cause the most trouble.
- Each tip says exactly what to do with the tongue, lips, teeth or voice, then gives a short exercise.
- In "sound", write the sound and an example word, such as: /θ/ in "think".

${HONESTY_RULES}`;

export const weakWords = (items: SpokenItem[]) =>
  items
    .flatMap((i) => i.words)
    .filter((w) => ["wrong", "unclear"].includes(wordStatus(w)))
    .map((w) => ({ word: w.word, score: Math.round(w.accuracy), weak_sounds: w.sounds.filter((s) => s.accuracy < 80) }));

export async function getPronunciation(userId: number, attemptId: number) {
  const [row] = await getDb()
    .select()
    .from(pronunciationResults)
    .where(and(eq(pronunciationResults.attemptId, attemptId), eq(pronunciationResults.userId, userId)));
  return row;
}

/** Writes tips once per attempt. Does nothing when there is nothing to improve. */
export async function createTips(user: SessionUser, attemptId: number) {
  const row = await getPronunciation(user.id, attemptId);
  if (!row || row.tips) return;
  const words = weakWords(row.details);
  if (!words.length) return;
  const { data } = await withUsage(user.id, "tips", () =>
    askStructured({
      system: SYSTEM,
      user: `${explanationStyle(user.currentLevel)}\n\n${JSON.stringify(words.slice(0, 30))}`,
      schema: tipsSchema,
      effort: "low",
    }),
  );
  await getDb().update(pronunciationResults).set({ tips: data }).where(eq(pronunciationResults.id, row.id));
}
