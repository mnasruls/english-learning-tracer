import { randomUUID } from "node:crypto";
import { cp, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import { exercises } from "@/db/schema";
import { readContent, syncContent } from "@/lib/exercises/content";
import { suggestLevel } from "@/lib/exercises/placement";
import { placementBands } from "@/lib/exercises/placement-data";
import { getAttempt, getExercise, listAttempts, listExercises, saveAttempt } from "@/lib/exercises/queries";
import { gradeQuiz, toPublicQuestion } from "@/lib/exercises/quiz";
import { getLesson, lessonsFor, lessonsOf } from "@/lib/lessons";
import { LEVELS } from "@/lib/levels";
import { countWords } from "@/lib/count-words";
import { makeUser, resetDb } from "./helpers";

beforeEach(resetDb);
afterAll(closeDb);

const questions = [
  { q: "1", answer: "a", wrong: ["b"], why: "x" },
  { q: "2", answer: "c", wrong: ["d"], why: "y" },
  { q: "3", answer: "e", wrong: ["f"], why: "z" },
];

describe("quiz", () => {
  it("scores right, wrong, unanswered and invented answers", () => {
    const { score, result } = gradeQuiz(questions, ["a", "d", null]);
    expect(score).toBe(33);
    expect(result.map((r) => r.chosen)).toEqual(["a", "d", null]);
    expect(gradeQuiz(questions, ["hack"]).result[0]?.chosen).toBeNull();
  });

  it("does not send the answer or explanation to the browser", () => {
    expect(Object.keys(toPublicQuestion(questions[0]!))).toEqual(["q", "options"]);
  });

  it("does not always put the answer in the same place", () => {
    const all = placementBands.flatMap((b) => b.questions);
    const places = all.map((q) => toPublicQuestion(q).options.indexOf(q.answer));
    expect(new Set(places).size).toBe(3);
  });
});

describe("placement", () => {
  it("suggests a level", () => {
    expect(suggestLevel({ A: 3, B1: 5, B2: 5, C1: 5 })).toBe("beginner");
    expect(suggestLevel({ A: 5, B1: 3, B2: 2, C1: 0 })).toBe("intermediate");
    expect(suggestLevel({ A: 5, B1: 5, B2: 4, C1: 3 })).toBe("advanced");
  });
});

describe("content sync", () => {
  it("loads every level, and running it twice makes no copies", async () => {
    const count = await syncContent();
    await syncContent();
    expect(await getDb().$count(exercises)).toBe(count);
    const user = await makeUser();
    for (const level of LEVELS) {
      const list = await listExercises(user.id, level);
      const per = (type: string) => list.filter((e) => e.type === type).length;
      expect([per("grammar_quiz"), per("vocabulary_quiz"), per("reading")]).toEqual([15, 3, 7]);
      expect([per("read_aloud"), per("similar_sounds"), per("dictation")]).toEqual([8, 4, 9]);
      expect(per("writing")).toBeGreaterThanOrEqual(10);
      expect(list.filter((e) => e.isCheckpoint && e.type === "writing")).toHaveLength(2);
    }
  });

  it("rejects a bad file without saving, and hides removed exercises", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "content-"));
    await cp("content", root, { recursive: true });
    const file = path.join(root, "beginner", "grammar.json");
    const data = JSON.parse(await readFile(file, "utf8"));
    const removed = data.pop();
    await syncContent();
    await writeFile(file, JSON.stringify(data));
    await syncContent(root);
    expect(await getExercise(removed.slug)).toBeUndefined();

    delete data[0].content.questions[0].answer;
    await writeFile(file, JSON.stringify(data));
    await getDb().update(exercises).set({ title: "before" }).where(eq(exercises.slug, data[1].slug));
    await expect(syncContent(root)).rejects.toThrow("grammar.json");
    expect((await getExercise(data[1].slug))?.title).toBe("before");
  });
});

describe("lessons", () => {
  it("lead only to exercises of the same level, and cover every quiz on grammar and words", async () => {
    const rows = await readContent();
    for (const level of LEVELS) {
      const own = rows.filter((r) => r.level === level);
      const linked = new Set(lessonsOf(level).flatMap((l) => l.practice));
      expect([...linked].filter((slug) => !own.some((r) => r.slug === slug))).toEqual([]);
      const quizzes = own.filter((r) => r.skill === "grammar" || r.skill === "vocabulary");
      expect(quizzes.filter((r) => !linked.has(r.slug)).map((r) => r.slug)).toEqual([]);
    }
    const slugs = LEVELS.flatMap((level) => lessonsOf(level).map((l) => l.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("are found by their own slug and by exercise", () => {
    expect(getLesson("beginner-to-be")?.level).toBe("beginner");
    expect(getLesson("nothing")).toBeUndefined();
    expect(lessonsFor("beginner-more-to-be").map((l) => l.slug)).toEqual(["beginner-to-be"]);
  });
});

describe("attempts", () => {
  it("are saved once per form and are private", async () => {
    await syncContent();
    const [mine, other] = [await makeUser("budi"), await makeUser("adik")];
    const exercise = (await getExercise("beginner-my-family"))!;
    const values = {
      userId: mine.id,
      exerciseId: exercise.id,
      submissionId: randomUUID(),
      answer: { kind: "writing" as const, text: "Hello" },
      wordCount: 1,
    };
    const [a, b] = await Promise.all([saveAttempt(values), saveAttempt(values)]);
    expect(a.attempt.id).toBe(b.attempt.id);
    expect([a.isNew, b.isNew].sort()).toEqual([false, true]);

    expect(await getAttempt(mine.id, a.attempt.id)).toBeDefined();
    expect(await getAttempt(other.id, a.attempt.id)).toBeUndefined();
    expect(await listAttempts(other.id)).toHaveLength(0);
    expect(await listAttempts(mine.id, { skill: "writing", level: "beginner" })).toHaveLength(1);
    expect(await listAttempts(mine.id, { skill: "reading" })).toHaveLength(0);
    const list = await listExercises(mine.id, "beginner");
    expect(list.filter((e) => e.done).map((e) => e.slug)).toEqual(["beginner-my-family"]);
  });
});

it("counts words", () => {
  expect(countWords("  Hello, it's  me - again! \n Yes. ")).toBe(5);
  expect(countWords("")).toBe(0);
});
