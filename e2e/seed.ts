import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/db";
import { users } from "../src/db/schema";
import { createUser } from "../src/lib/auth/users";
import { getExercise } from "../src/lib/exercises/queries";
import type { SpokenItem } from "../src/lib/speech/pronunciation";
import { saveSpeaking } from "../src/lib/speech/save";
import { seedWriting } from "../tests/support/seed-progress";

// Each browser test has its own user, because the tests run side by side.
const names = ["adik", "budi", "tamu", "baru", "bicara", "kata", "atur", "pelajar", "tulis", "rencana"];
const people = await Promise.all(
  names.map((username) => createUser({ username, password: "e2e password 123", timezone: "Asia/Jakarta" })),
);

// "rencana" already has a level, so the home page shows a plan.
await getDb().update(users).set({ placedAt: new Date() }).where(eq(users.username, "rencana"));

// Three months of slowly improving work for "adik".
const user = people[0]!;
for (let i = 0; i < 24; i++) {
  const daysAgo = 90 - i * 3.7;
  await seedWriting(user.id, daysAgo, 3 + Math.floor(i / 5) + (i % 3 === 0 ? 1 : 0), {
    slug: i % 8 === 0 ? "beginner-last-weekend" : "beginner-my-family",
    categories: ["tense", "article", ...(i < 14 ? (["spelling", "tense", "plural"] as const) : [])],
  });
}
const item: SpokenItem = {
  text: "",
  accuracy: 62,
  fluency: 88,
  completeness: 75,
  words: [
    { word: "I", accuracy: 97, error: "none", sounds: [{ ipa: "aɪ", accuracy: 97 }] },
    {
      word: "think",
      accuracy: 45,
      error: "mispronounced",
      sounds: [
        { ipa: "θ", accuracy: 12 },
        { ipa: "ɪ", accuracy: 74 },
        { ipa: "ŋ", accuracy: 92 },
        { ipa: "k", accuracy: 95 },
      ],
    },
    { word: "the", accuracy: 72, error: "none", sounds: [{ ipa: "ð", accuracy: 58 }, { ipa: "ə", accuracy: 90 }] },
    { word: "sink", accuracy: 0, error: "skipped", sounds: [] },
  ],
};
const exercise = (await getExercise("intermediate-sounds-think-and-sink"))!;
await saveSpeaking(user.id, exercise, randomUUID(), [item, item, item]);
await closeDb();
