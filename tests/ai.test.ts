import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import { aiUsage, assessments, attempts, mistakes } from "@/db/schema";
import { assessAttempt, claimAttempt } from "@/lib/ai/assess";
import { bandToStep, stepLabel } from "@/lib/ai/bands";
import { locateMistakes, splitByMistakes } from "@/lib/ai/mistakes";
import { getAssessment } from "@/lib/ai/queries";
import { syncContent } from "@/lib/exercises/content";
import { getExercise, saveAttempt } from "@/lib/exercises/queries";
import { makeUser, resetDb } from "./helpers";
import { sampleAssessment, startAiStub, type StubReply } from "./support/ai-stub";

const TEXT = "She go to school every day becaus she likes it very much.";
let next: StubReply;
let stub: Awaited<ReturnType<typeof startAiStub>>;

beforeAll(async () => {
  stub = await startAiStub(() => next);
  process.env.ANTHROPIC_BASE_URL = stub.url;
  process.env.ANTHROPIC_API_KEY = "test";
});
beforeEach(async () => {
  await resetDb();
  await syncContent();
  next = { json: sampleAssessment };
  stub.requests.length = 0;
});
afterAll(async () => {
  await stub.close();
  await closeDb();
});

async function submit(userId: number) {
  const exercise = (await getExercise("beginner-my-family"))!;
  const { attempt } = await saveAttempt({
    userId,
    exerciseId: exercise.id,
    submissionId: randomUUID(),
    answer: { kind: "writing", text: TEXT },
    wordCount: 12,
    status: "pending",
  });
  return attempt.id;
}
async function check(userId: number, id: number) {
  if (await claimAttempt(userId, id)) await assessAttempt(userId, id);
  const [row] = await getDb().select().from(attempts).where(eq(attempts.id, id));
  return row!;
}

describe("assessment", () => {
  it("saves scores and only the mistakes that are in the text", async () => {
    const user = await makeUser();
    const id = await submit(user.id);
    expect((await check(user.id, id)).status).toBe("done");
    const saved = (await getAssessment({ attemptId: id }))!;
    expect([saved.grammar, saved.vocabulary, saved.clarity, saved.task]).toEqual([4, 6, 7, 8]);
    expect(saved.mistakes.map((m) => m.original)).toEqual(["She go", "becaus"]);
    expect([saved.inputTokens, saved.outputTokens]).toEqual([1000, 500]);
    expect(stub.requests[0]?.messages[0]?.content).toContain(TEXT);
    const [usage] = await getDb().select().from(aiUsage);
    expect(usage).toMatchObject({ kind: "assessment", inputTokens: 1000 });
  });

  it.each([
    ["a refusal", { stop_reason: "refusal", json: {} }, "refused"],
    ["a schema failure", { stop_reason: "schema_enforcement_failed", text: '{"gram' }, "invalid"],
    ["a cut-off answer", { stop_reason: "max_tokens", text: '{"gram' }, "invalid"],
    ["a wrong structure", { json: { hello: 1 } }, "invalid"],
    ["a bad key", { status: 401 }, "not_configured"],
    ["a bad request", { status: 400 }, "unavailable"],
  ])("saves %s as failed, and a retry works", async (_name, reply, error) => {
    const user = await makeUser();
    const id = await submit(user.id);
    next = reply;
    expect(await check(user.id, id)).toMatchObject({ status: "failed", error });
    next = { json: sampleAssessment };
    expect(await check(user.id, id)).toMatchObject({ status: "done", error: null });
  });

  it("pays once when two tabs start the same check", async () => {
    const user = await makeUser();
    const id = await submit(user.id);
    await Promise.all([check(user.id, id), check(user.id, id), check(user.id, id)]);
    await check(user.id, id);
    expect(stub.requests).toHaveLength(1);
    expect(await getDb().$count(assessments)).toBe(1);
  });

  it("can restart a check that stopped halfway, but not one that is running", async () => {
    const user = await makeUser();
    const id = await submit(user.id);
    expect(await claimAttempt(user.id, id)).toBe(true);
    expect(await claimAttempt(user.id, id)).toBe(false);
    await getDb().update(attempts).set({ checkStartedAt: new Date(Date.now() - 6 * 60_000) });
    expect(await claimAttempt(user.id, id)).toBe(true);
  });

  it("does not check another user's writing", async () => {
    const [mine, other] = [await makeUser("budi"), await makeUser("adik")];
    expect(await claimAttempt(other.id, await submit(mine.id))).toBe(false);
  });

  it("enforces the daily limit, also in parallel, and does not count unbilled failures", async () => {
    const user = await makeUser();
    next = { status: 401 };
    await check(user.id, await submit(user.id));
    expect(await getDb().$count(aiUsage)).toBe(0);
    next = { json: sampleAssessment };
    const ids: number[] = [];
    for (let i = 0; i < 12; i++) ids.push(await submit(user.id));
    const rows = await Promise.all(ids.map((id) => check(user.id, id)));
    expect(rows.filter((r) => r.status === "done")).toHaveLength(10);
    expect(rows.filter((r) => r.error === "limit")).toHaveLength(2);
    expect(await getDb().$count(mistakes)).toBe(20);
  });
});

describe("helpers", () => {
  it("convert bands to steps and back", () => {
    expect(bandToStep({ cefr: "A1", position: "low" })).toBe(1);
    expect(bandToStep({ cefr: "C2", position: "high" })).toBe(18);
    expect(stepLabel(8)).toBe("B1 mid");
  });

  it("find repeated mistakes, curly quotes and whole words only", () => {
    const text = "I dont know. I dont care. It’s teh cat, the category.";
    const quotes = ["dont", "dont", "dont", "It's teh", "categor"].map((original) => ({ original }));
    const found = locateMistakes(text, quotes);
    expect(found.map((f) => text.slice(f.start, f.end))).toEqual(["dont", "dont", "It’s teh"]);
    expect(splitByMistakes(text, found).map((p) => p.text).join("")).toBe(text);
  });
});
