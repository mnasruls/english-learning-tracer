import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { Rating } from "ts-fsrs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import { users, wordReviews, words } from "@/db/schema";
import { getSessionUser, createSession, type SessionUser } from "@/lib/auth/sessions";
import { exportData } from "@/lib/export";
import { syncContent } from "@/lib/exercises/content";
import { getExercise, saveAttempt } from "@/lib/exercises/queries";
import { createQuiz, getQuiz, reportQuestion, submitQuiz } from "@/lib/mistake-quiz/quiz";
import { loadFamily, loadStreak } from "@/lib/streak/queries";
import { computeStreak } from "@/lib/streak/streak";
import { addWord, countDue, deleteWord, findSentence, listWords, reviewWord } from "@/lib/words/review";
import { makeUser, resetDb } from "./helpers";
import { startAiStub, type StubReply } from "./support/ai-stub";
import { seedWriting } from "./support/seed-progress";

let next: StubReply;
let stub: Awaited<ReturnType<typeof startAiStub>>;
let user: SessionUser;
beforeAll(async () => {
  stub = await startAiStub(() => next);
  process.env.ANTHROPIC_BASE_URL = stub.url;
  process.env.ANTHROPIC_API_KEY = "test";
});
beforeEach(async () => {
  await resetDb();
  await syncContent();
  user = await makeUser();
});
afterAll(async () => {
  await stub.close();
  await closeDb();
});

describe("words", () => {
  it("are saved once, and are private", async () => {
    const word = { word: "Umbrella", meaning: "payung", example: "" };
    expect(await addWord(user.id, word)).toBe(true);
    expect(await addWord(user.id, { ...word, word: "umbrella" })).toBe(false);
    const other = await makeUser("adik");
    expect(await addWord(other.id, word)).toBe(true);
    const [mine] = await listWords(user.id);
    await deleteWord(other.id, mine!.id);
    expect(await listWords(user.id)).toHaveLength(1);
    expect(await reviewWord(other.id, mine!.id, Rating.Good, mine!.due)).toBeUndefined();
  });

  it("come back later when they were easy, and a double click counts once", async () => {
    await addWord(user.id, { word: "easy", meaning: "", example: "" });
    await addWord(user.id, { word: "hard", meaning: "", example: "" });
    const [easy, hard] = await listWords(user.id);
    const now = new Date();
    const results = await Promise.all([
      reviewWord(user.id, easy!.id, Rating.Easy, easy!.due, now),
      reviewWord(user.id, easy!.id, Rating.Easy, easy!.due, now),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    const again = await reviewWord(user.id, hard!.id, Rating.Again, hard!.due, now);
    expect(results.find(Boolean)!.getTime()).toBeGreaterThan(now.getTime() + 86_400_000);
    expect(again!.getTime()).toBeLessThan(now.getTime() + 3_600_000);
    expect(await countDue(user.id)).toBe(0);
    expect(await getDb().$count(wordReviews)).toBe(2);

    // The saved memory state must still work after it was stored as JSON.
    const [stored] = await getDb().select().from(words).where(eq(words.id, easy!.id));
    const later = new Date(stored!.due.getTime() + 1000);
    const third = await reviewWord(user.id, easy!.id, Rating.Good, stored!.due, later);
    expect(third!.getTime()).toBeGreaterThan(later.getTime() + 86_400_000);
  });

  it("find their sentence in a text", () => {
    expect(findSentence("It is hot. The Market is quiet! Bye.", "market")).toBe("The Market is quiet!");
    expect(findSentence("It is hot.", "cold")).toBe("");
  });
});

describe("streak", () => {
  const days = (...list: string[]) => new Map(list.map((d) => [d, 1]));
  // 2026-03-09 is a Monday.
  it("counts days in a row, and waits for today", () => {
    expect(computeStreak(days("2026-03-10", "2026-03-11"), 1, "2026-03-11").streak).toBe(2);
    expect(computeStreak(days("2026-03-10", "2026-03-11"), 1, "2026-03-12").streak).toBe(2);
    expect(computeStreak(new Map(), 1, "2026-03-12").streak).toBe(0);
  });

  it("forgives one missed day per week, not two", () => {
    expect(computeStreak(days("2026-03-09", "2026-03-11", "2026-03-12"), 1, "2026-03-12").streak).toBe(3);
    expect(computeStreak(days("2026-03-09", "2026-03-11", "2026-03-13"), 1, "2026-03-13").streak).toBe(2);
    // Sunday and Monday are in different weeks, but two days in a row are still too many.
    expect(computeStreak(days("2026-03-07", "2026-03-10"), 1, "2026-03-10").streak).toBe(1);
  });

  it("needs the daily goal", () => {
    expect(computeStreak(new Map([["2026-03-11", 2], ["2026-03-10", 1]]), 2, "2026-03-11").streak).toBe(1);
  });

  it("counts saved work, with a word review once a day", async () => {
    const exercise = (await getExercise("beginner-my-family"))!;
    await saveAttempt({
      userId: user.id,
      exerciseId: exercise.id,
      submissionId: randomUUID(),
      answer: { kind: "writing", text: "x" },
    });
    await getDb().insert(wordReviews).values([1, 2, 3].map((rating) => ({ userId: user.id, rating })));
    expect(await loadStreak(user)).toEqual({ streak: 1, doneToday: 2, goal: 1 });
  });
});

describe("family", () => {
  it("shows only people who share, and only harmless facts", async () => {
    const other = await makeUser("adik");
    await seedWriting(other.id, 0, 5);
    expect(await loadFamily(user.id)).toEqual([]);
    await getDb().update(users).set({ shareProgress: true }).where(eq(users.id, other.id));
    expect(await loadFamily(user.id)).toEqual([
      { username: "adik", level: "beginner", streak: 1, activeDays: 1, activities: 1 },
    ]);
  });
});

describe("quiz from mistakes", () => {
  const question = (q: string) => ({ q, answer: "have", wrong: ["has", "having"], why: "Use have with I." });

  it("needs a pattern first", async () => {
    await seedWriting(user.id, 1, 5, { categories: ["tense", "tense"] });
    expect(await createQuiz(user)).toBeUndefined();
  });

  it("removes broken questions, is graded, and ignores reported questions", async () => {
    await seedWriting(user.id, 1, 5, { categories: ["tense", "tense", "tense", "article"] });
    const broken = { ...question("broken ___"), wrong: ["have"] };
    next = { json: { rule: "Rule", questions: [question("1 ___"), broken, question("2 ___"), question("3 ___")] } };
    const id = (await createQuiz(user))!;
    expect(await getQuiz(user.id, id)).toMatchObject({ category: "tense", questions: [{}, {}, {}] });
    await submitQuiz(user.id, id, ["have", "has", null]);
    await submitQuiz(user.id, id, ["have", "have", "have"]);
    await reportQuestion(user.id, id, 1);
    await reportQuestion(user.id, id, 1);
    const quiz = (await getQuiz(user.id, id))!;
    expect(quiz.result?.map((r) => r.chosen)).toEqual(["have", "has", null]);
    expect(quiz.reported).toEqual([1]);
    const other = await makeUser("adik");
    expect(await getQuiz(other.id, id)).toBeUndefined();
  });

  it("fails cleanly when too few questions are usable", async () => {
    await seedWriting(user.id, 1, 5, { categories: ["tense", "tense", "tense"] });
    next = { json: { rule: "Rule", questions: [question("1 ___")] } };
    await expect(createQuiz(user)).rejects.toThrow("incomplete");
  });
});

it("exports one user's data without secrets", async () => {
  const other = await makeUser("adik");
  await seedWriting(user.id, 1, 5, { categories: ["tense"] });
  await seedWriting(other.id, 2, 5);
  const { token } = await createSession(user.id);
  const data = await exportData((await getSessionUser(token))!);
  expect(data.attempts).toHaveLength(1);
  expect(data.mistakes).toHaveLength(1);
  expect(JSON.stringify(data)).not.toMatch(/passwordHash|tokenHash|\$argon2/);
});
