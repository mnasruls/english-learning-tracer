import { createEmptyCard, fsrs, Rating, type Grade } from "ts-fsrs";
import { and, asc, eq, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../../db";
import { wordReviews, words } from "../../db/schema";

export const wordSchema = z.object({
  word: z.string().trim().min(1, "Write a word.").max(80, "That is too long. Save a word or a short phrase."),
  meaning: z.string().trim().max(300).default(""),
  example: z.string().trim().max(500).default(""),
});

export const GRADES = [
  { grade: Rating.Again, label: "Again" },
  { grade: Rating.Hard, label: "Hard" },
  { grade: Rating.Good, label: "Good" },
  { grade: Rating.Easy, label: "Easy" },
] as const;

const scheduler = fsrs();

export async function addWord(userId: number, input: z.infer<typeof wordSchema>) {
  const [row] = await getDb()
    .insert(words)
    .values({ userId, ...input, card: createEmptyCard() })
    .onConflictDoNothing()
    .returning({ id: words.id });
  return row !== undefined;
}

export const listWords = (userId: number) =>
  getDb().select().from(words).where(eq(words.userId, userId)).orderBy(asc(words.due), asc(words.id));

export const countDue = (userId: number) =>
  getDb().$count(words, and(eq(words.userId, userId), lte(words.due, new Date())));

export async function nextDueWord(userId: number) {
  const [row] = await getDb()
    .select()
    .from(words)
    .where(and(eq(words.userId, userId), lte(words.due, new Date())))
    .orderBy(asc(words.due), asc(words.id))
    .limit(1);
  return row;
}

/** `due` is the date the user saw, so pressing a button twice counts once. */
export async function reviewWord(userId: number, wordId: number, grade: Grade, due: Date, now = new Date()) {
  return getDb().transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(words)
      .where(and(eq(words.id, wordId), eq(words.userId, userId)))
      .for("update");
    if (!row || row.due.getTime() !== due.getTime()) return undefined;
    const { card } = scheduler.next(row.card, now, grade);
    await tx.update(words).set({ card, due: card.due }).where(eq(words.id, wordId));
    await tx.insert(wordReviews).values({ userId, wordId, rating: grade });
    return card.due;
  });
}

export async function deleteWord(userId: number, wordId: number) {
  await getDb()
    .delete(words)
    .where(and(eq(words.id, wordId), eq(words.userId, userId)));
}

/** Finds the sentence of a text that contains the word. */
export function findSentence(text: string, word: string) {
  const sentences = text.match(/[^.!?\n]+[.!?]*["”’]?/g) ?? [];
  const wanted = word.trim().toLowerCase();
  return sentences.find((s) => s.toLowerCase().includes(wanted))?.trim() ?? "";
}
