import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { Rating } from "ts-fsrs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import { aiUsage, attempts, mistakes, words } from "@/db/schema";
import { assessAttempt, claimAttempt } from "@/lib/ai/assess";
import { compareVersions } from "@/lib/ai/compare";
import { locateMistakes } from "@/lib/ai/mistakes";
import type { SessionUser } from "@/lib/auth/sessions";
import { syncContent } from "@/lib/exercises/content";
import { getExercise, listRewrites, saveAttempt } from "@/lib/exercises/queries";
import { explainAnswer } from "@/lib/explain/explain";
import { topCategory } from "@/lib/mistake-quiz/quiz";
import { buildPlan, chooseSkill, loadPlan, writingScore, type PlanAttempt } from "@/lib/plan/plan";
import { loadProgress, nextCheckpoint, recentMistakes } from "@/lib/progress/queries";
import { loadStreak } from "@/lib/streak/queries";
import { addWord, nextDueWord, reviewWord } from "@/lib/words/review";
import { makeUser, resetDb } from "./helpers";
import { sampleAssessment, startAiStub, type StubReply } from "./support/ai-stub";

const explanation = { also_right: false, explanation: "Because.", tip: "Remember.", examples: ["A.", "B."] };
let next: StubReply;
let stub: Awaited<ReturnType<typeof startAiStub>>;
let user: SessionUser;

beforeAll(async () => {
  stub = await startAiStub(() => next);
  process.env.ANTHROPIC_BASE_URL = stub.url;
  process.env.ANTHROPIC_API_KEY = "test";
  delete process.env.AZURE_SPEECH_KEY;
});
beforeEach(async () => {
  await resetDb();
  await syncContent();
  user = await makeUser();
  next = { json: sampleAssessment };
  stub.requests.length = 0;
});
afterAll(async () => {
  await stub.close();
  await closeDb();
});

describe("comparing two versions", () => {
  const OLD = "She go to school every day becaus she likes it. I am agree with she.";
  const list = [
    { original: "She go", correction: "She goes" },
    { original: "becaus", correction: "because" },
    { original: "am agree", correction: "agree" },
    { original: "she", correction: "her" },
  ];
  const compare = (text: string, found: { original: string }[] = []) => {
    // "with she" is the last mistake, so "she" must not be found earlier.
    const old = locateMistakes(OLD, list.slice(0, 3));
    const start = OLD.lastIndexOf("she");
    const result = compareVersions(
      { text: OLD, mistakes: [...old, { ...list[3]!, start, end: start + 3 }] },
      { text, mistakes: locateMistakes(text, found) },
    );
    return { ...result, statuses: result.mistakes.map((m) => m.status), marked: result.changed.map((c) => text.slice(c.start, c.end)) };
  };

  it("sees nothing fixed in the same text", () => {
    const { statuses, changed } = compare(OLD);
    expect(statuses).toEqual(["same", "same", "same", "same"]);
    expect(changed).toEqual([]);
  });

  it("sees everything fixed", () => {
    const { statuses, marked, mistakes: m } = compare("She goes to school every day because she likes it. I agree with her.");
    expect(statuses).toEqual(["fixed", "fixed", "fixed", "fixed"]);
    expect(marked).toEqual(["goes", "because", "her"]);
    expect(m[0]!.now).toBe("She goes");
  });

  it("separates a wrong change from an untouched mistake and a new one", () => {
    const { statuses, others } = compare(
      "She going to schol every day really becaus she likes it. I agree with her.",
      [{ original: "She going" }, { original: "schol" }, { original: "becaus" }],
    );
    expect(statuses).toEqual(["not_right", "same", "fixed", "fixed"]);
    expect(others.map((m) => m.original)).toEqual(["schol"]);
  });

  it("handles a removed sentence and a very long text", () => {
    const { statuses, mistakes: m } = compare("She goes to school every day.");
    expect(statuses).toEqual(["fixed", "fixed", "fixed", "fixed"]);
    expect(m[2]!.now).not.toContain("agree");
    const long = "!".repeat(12_000);
    expect(compareVersions({ text: long, mistakes: [] }, { text: long, mistakes: [] }).mistakes).toEqual([]);
  });
});

describe("a rewrite", () => {
  const write = async (text: string, revises?: number) => {
    const exercise = (await getExercise("beginner-last-weekend"))!;
    const { attempt } = await saveAttempt({
      userId: user.id,
      exerciseId: exercise.id,
      submissionId: randomUUID(),
      revises,
      answer: { kind: "writing", text },
      wordCount: 12,
      status: "pending",
    });
    await claimAttempt(user.id, attempt.id);
    await assessAttempt(user.id, attempt.id);
    return attempt.id;
  };

  it("is checked and linked, but never counts in progress", async () => {
    const TEXT = "She go to school every day becaus she likes it very much.";
    const first = await write(TEXT);
    await getDb().update(attempts).set({ submittedAt: new Date(Date.now() - 86_400_000 * 40) }).where(eq(attempts.id, first));
    const due = await nextCheckpoint(user.id, "beginner");
    const second = await write(`${TEXT} Yes.`, first);

    expect((await listRewrites(user.id, first)).map((r) => r.id)).toEqual([second]);
    expect(await listRewrites(user.id + 1, first)).toEqual([]);
    expect(await getDb().$count(mistakes)).toBe(4);
    const progress = await loadProgress(user.id);
    expect(progress.writings.map((w) => w.attemptId)).toEqual([first]);
    expect(progress.activity.map((a) => a.words)).toEqual([12, 0]);
    expect(await recentMistakes(user.id, new Date(0))).toHaveLength(2);
    expect(await nextCheckpoint(user.id, "beginner")).toEqual(due);
    // Two in the first text and two in the rewrite are not a pattern of three.
    expect(await topCategory(user.id)).toBeUndefined();
    // It is still work, so it keeps the streak.
    expect((await loadStreak(user)).doneToday).toBe(1);
  });
});

describe("explaining an answer", () => {
  const item = { q: "She ___ tea.", chosen: "drink", answer: "drinks", why: "Add -s." };

  it("is paid for once per question, answer and language", async () => {
    next = { json: explanation };
    const other = await makeUser("adik");
    expect(await explainAnswer(user.id, { item, level: "beginner" }, "en")).toEqual(explanation);
    await explainAnswer(other.id, { item, level: "beginner" }, "en");
    expect(stub.requests).toHaveLength(1);
    await explainAnswer(user.id, { item, level: "beginner" }, "id");
    await explainAnswer(user.id, { item: { ...item, chosen: null }, level: "beginner" }, "en");
    await explainAnswer(user.id, { item, level: "beginner", passage: "A text about tea." }, "en");
    expect(stub.requests).toHaveLength(4);
    expect(String(stub.requests[1]!.messages[0]!.content)).toContain("Indonesian");
    expect(String(stub.requests[2]!.messages[0]!.content)).toContain("(not answered)");
    expect(String(stub.requests[3]!.messages[0]!.content)).toContain("A text about tea.");
  });

  it("saves nothing after an error, and stops at the daily limit", async () => {
    next = { status: 400 };
    await expect(explainAnswer(user.id, { item, level: "beginner" }, "en")).rejects.toMatchObject({ code: "unavailable" });
    await getDb().insert(aiUsage).values(Array.from({ length: 20 }, () => ({ userId: user.id, kind: "explain" as const })));
    next = { json: explanation };
    await expect(explainAnswer(user.id, { item, level: "beginner" }, "en")).rejects.toMatchObject({ code: "limit" });
  });
});

describe("today's plan", () => {
  const TODAY = "2026-03-11";
  const tries = (skill: "reading" | "grammar" | "writing", scores: (number | null)[], day = "2026-03-10") =>
    scores.map((score) => ({ slug: skill, skill, day, score }));
  const choose = (past: ReturnType<typeof tries>) => chooseSkill(past, ["reading", "grammar", "writing"], TODAY);

  it("chooses a weak skill, then a forgotten one, then the lowest", () => {
    expect(choose([...tries("reading", [90, 90]), ...tries("grammar", [40, 60])])?.reason).toBe(
      "Your weakest skill is grammar: 50% lately",
    );
    // One bad result is not a pattern yet, and old results do not count for ever.
    expect(choose([...tries("reading", [90]), ...tries("grammar", [40])])?.skill).toBe("writing");
    expect(choose([...tries("grammar", [0, 0, 90, 90, 90, 90, 90]), ...tries("reading", [80])])?.skill).toBe("writing");
    const all = [...tries("grammar", [75]), ...tries("reading", [90]), ...tries("writing", [95])];
    expect(choose(all)?.skill).toBe("grammar");
    expect(choose([...tries("reading", [90], "2026-02-25"), ...all.filter((a) => a.skill !== "reading")])).toEqual({
      skill: "reading",
      reason: "You have not practised reading for two weeks",
    });
    expect(chooseSkill([], [], TODAY)).toBeUndefined();
  });

  it("puts writing bands next to percentages", () => {
    expect(writingScore("intermediate", 7)).toBe(70);
    expect(writingScore("advanced", 12)).toBeLessThan(70);
    expect(writingScore("beginner", 9)).toBe(100);
  });

  it("stays the same while it is being done", () => {
    const exercises = ["r1", "r2", "g1", "g2"].map((slug) => ({
      slug,
      title: slug,
      skill: slug[0] === "r" ? ("reading" as const) : ("grammar" as const),
      isCheckpoint: false,
    }));
    const lessons = [{ slug: "l1", title: "L1", practice: ["g1"] }, { slug: "l2", title: "L2", practice: ["g2"] }];
    const plan = (attempts: PlanAttempt[]) =>
      buildPlan({ today: TODAY, exercises, attempts, lessons, words: { due: 0, reviewedToday: 0 } });
    expect(plan([]).map((i) => [i.href, i.done])).toEqual([["/exercises/r1", false], ["/lessons/l1", false]]);
    const done = ["r1", "g1"].map((slug) => ({ slug, day: TODAY, score: 100 }));
    expect(plan(done).map((i) => [i.href, i.done])).toEqual([["/exercises/r1", true], ["/lessons/l1", true]]);
    const yesterday = done.map((a) => ({ ...a, day: "2026-03-10" }));
    expect(plan(yesterday).map((i) => i.href)).toEqual(["/exercises/r2", "/lessons/l2"]);
    // When everything is done, the weakest result comes back and there is no lesson left.
    const everything = exercises.map((e) => ({ slug: e.slug, day: "2026-03-10", score: e.slug === "g2" ? 72 : 95 }));
    expect(plan(everything).map((i) => i.href)).toEqual(["/exercises/g2"]);
  });

  it("works with real content, for one user only", async () => {
    const now = new Date();
    const other = await makeUser("adik");
    await addWord(user.id, { word: "rice", meaning: "", example: "" });
    const plan = await loadPlan(user, new Date(now.getTime() + 1000));
    expect(plan.map((i) => i.key)).toEqual(["words", "exercise", "lesson"]);
    expect(plan[0]!.title).toBe("Review 1 word");
    expect((await loadPlan(other)).map((i) => i.key)).toEqual(["exercise", "lesson"]);

    // "Again" brings the word back within minutes, but today's review is done.
    const word = (await nextDueWord(user.id))!;
    await reviewWord(user.id, word.id, Rating.Again, word.due);
    await getDb().update(words).set({ due: new Date(now.getTime() - 1000) });
    expect((await loadPlan(user))[0]).toMatchObject({ key: "words", done: true });

    const slug = plan[1]!.href.split("/").at(-1)!;
    const exercise = (await getExercise(slug))!;
    await saveAttempt({
      userId: user.id,
      exerciseId: exercise.id,
      submissionId: randomUUID(),
      answer: { kind: "quiz", result: [] },
      score: 20,
    });
    expect((await loadPlan(user))[1]).toEqual({ ...plan[1], done: true });
  });
});
