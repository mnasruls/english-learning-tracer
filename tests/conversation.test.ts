import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import { aiUsage, assessments, conversations, messages, pronunciationResults } from "@/db/schema";
import { getAssessment } from "@/lib/ai/queries";
import type { SessionUser } from "@/lib/auth/sessions";
import { removeUnanswered, reply, startConversation, takeTurn, type UserMessage } from "@/lib/conversation/chat";
import { getConversation } from "@/lib/conversation/queries";
import { claimReport, conversationMistakes, writeReport } from "@/lib/conversation/report";
import { MAX_USER_MESSAGES, SCENARIOS, splitFix } from "@/lib/conversation/scenarios";
import { loadProgress } from "@/lib/progress/queries";
import { makeUser, resetDb } from "./helpers";
import { sampleAssessment, startAiStub, type StubReply } from "./support/ai-stub";

let next: StubReply;
let stub: Awaited<ReturnType<typeof startAiStub>>;
let user: SessionUser;
const typed = (text: string): UserMessage => ({ text, inputMode: "text" });
const start = (scenario = "ordering-food") =>
  startConversation(user.id, { scenario, level: "beginner", mode: "at_end" });
async function say(id: number, message?: UserMessage) {
  await takeTurn(user.id, id, message);
  let streamed = "";
  await reply(user.id, id, (text) => (streamed += text));
  return streamed;
}

beforeAll(async () => {
  stub = await startAiStub(() => next);
  process.env.ANTHROPIC_BASE_URL = stub.url;
  process.env.ANTHROPIC_API_KEY = "test";
});
beforeEach(async () => {
  await resetDb();
  user = await makeUser();
  next = { text: "Great! Anything else?" };
  stub.requests.length = 0;
});
afterAll(async () => {
  await stub.close();
  await closeDb();
});

describe("chat", () => {
  it("streams a reply, and sends the history back unchanged", async () => {
    const id = await start();
    expect(await say(id, typed("I want eat rice"))).toBe("Great! Anything else?");
    await say(id, typed("Water please"));
    const [first, second] = stub.requests;
    expect(second!.system).toBe(first!.system);
    // The second request must begin with exactly the first one.
    expect(second!.messages.slice(0, first!.messages.length)).toEqual(first!.messages);
    expect(second!.messages[3]!.content).toMatchObject([
      { type: "thinking", signature: "stub-signature" },
      { type: "text", text: "Great! Anything else?" },
    ]);
  });

  it("can retry a failed reply without losing the message", async () => {
    const id = await start();
    next = { stop_reason: "refusal", text: "" };
    await expect(say(id, typed("Hello"))).rejects.toThrow("declined");
    await expect(takeTurn(user.id, id, typed("Again"))).rejects.toThrow("no reply yet");
    next = { text: "Hi!" };
    await say(id);
    const saved = await getConversation(user.id, id);
    expect(saved?.messages.map((m) => m.text).slice(1)).toEqual(["Hello", "Hi!"]);
    await expect(takeTurn(user.id, id)).rejects.toThrow("nothing to try again");
  });

  it("can take back an unanswered message, but not an answered one", async () => {
    const id = await start();
    await say(id, typed("One"));
    await removeUnanswered(user.id, id);
    expect((await getConversation(user.id, id))?.messages).toHaveLength(3);
    next = { status: 400 };
    await expect(say(id, typed("Two"))).rejects.toThrow();
    await removeUnanswered(user.id, id);
    expect((await getConversation(user.id, id))?.messages).toHaveLength(3);
  });

  it("accepts only one message at a time", async () => {
    const id = await start();
    const results = await Promise.allSettled([takeTurn(user.id, id, typed("A")), takeTurn(user.id, id, typed("B"))]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await getDb().$count(messages, eq(messages.role, "user"))).toBe(1);
  });

  it("limits messages per conversation and conversations per day", async () => {
    const id = await start();
    await say(id, typed("1"));
    const more = Array.from({ length: MAX_USER_MESSAGES - 1 }, () => [
      { conversationId: id, role: "user" as const, text: "x" },
      { conversationId: id, role: "assistant" as const, text: "y" },
    ]);
    await getDb().insert(messages).values(more.flat());
    await expect(takeTurn(user.id, id, typed("21"))).rejects.toThrow("full");
    await say(await start(), typed("Hi"));
    const third = await start();
    await expect(takeTurn(user.id, third, typed("Hi"))).rejects.toThrow("limit");
    expect(await getDb().$count(aiUsage, eq(aiUsage.kind, "conversation"))).toBe(2);
  });

  it("is private", async () => {
    const id = await start();
    const other = await makeUser("adik");
    expect(await getConversation(other.id, id)).toBeUndefined();
    await expect(takeTurn(other.id, id, typed("Hi"))).rejects.toThrow();
    expect(await claimReport(other.id, id)).toBe(false);
  });

  it("accepts an own topic, but not an empty one", async () => {
    const id = await startConversation(user.id, { scenario: "custom", topic: " football ", level: "beginner", mode: "at_end" });
    expect((await getConversation(user.id, id))?.title).toBe("football");
    await expect(start("custom")).rejects.toThrow("Choose");
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(16);
  });

  it("separates a correction from the reply", () => {
    expect(splitFix('Fix: "I go" → "I went"\n\nNice!')).toEqual({ fix: '"I go" → "I went"', reply: "Nice!" });
    expect(splitFix("Nice!")).toEqual({ reply: "Nice!" });
  });
});

describe("report", () => {
  it("never reports spelling in spoken messages, and never judges the partner", () => {
    const turns = [
      { role: "assistant" as const, text: "Partner say hello", inputMode: "text" as const },
      { role: "user" as const, text: "I like teh rice", inputMode: "voice" as const },
      { role: "user" as const, text: "She like teh soup", inputMode: "text" as const },
    ];
    const mistake = (original: string, category: "spelling" | "agreement") => ({
      original,
      correction: "x",
      category,
      explanation: "",
    });
    const found = conversationMistakes(turns, [
      mistake("teh", "spelling"),
      mistake("She like", "agreement"),
      mistake("teh", "spelling"),
      mistake("Partner say", "agreement"),
    ]);
    expect(found.map((m) => [m.original, m.category])).toEqual([
      ["She like", "agreement"],
      ["teh", "spelling"],
    ]);
  });

  it("saves scores, pronunciation and progress once", async () => {
    const id = await start();
    const pronunciation = {
      text: "She go home",
      accuracy: 80,
      fluency: 90,
      completeness: 100,
      words: [{ word: "she", accuracy: 80, error: "none" as const, sounds: [] }],
    };
    await say(id, { text: "She go home", inputMode: "voice", pronunciation });
    next = { json: sampleAssessment };
    const claims = await Promise.all([claimReport(user.id, id), claimReport(user.id, id)]);
    expect(claims.filter(Boolean)).toHaveLength(1);
    await writeReport(user.id, id);
    await writeReport(user.id, id);
    expect(await getDb().$count(assessments)).toBe(1);
    expect(await getDb().$count(pronunciationResults)).toBe(1);
    expect((await getAssessment({ conversationId: id }))?.mistakes.map((m) => m.original)).toEqual(["She go"]);
    await expect(takeTurn(user.id, id, typed("More"))).rejects.toThrow("finished");

    const progress = await loadProgress(user.id);
    expect(progress.writings).toHaveLength(0);
    expect(progress.conversations).toMatchObject([{ title: "Ordering food", grammar: 4 }]);
    expect(progress.activity).toMatchObject([{ words: 3 }]);
  });

  it("can be tried again after an error", async () => {
    const id = await start();
    await say(id, typed("She go"));
    next = { stop_reason: "max_tokens", text: "{" };
    await claimReport(user.id, id);
    await writeReport(user.id, id);
    const [row] = await getDb().select().from(conversations);
    expect(row).toMatchObject({ status: "failed", error: "invalid" });
    next = { json: sampleAssessment };
    expect(await claimReport(user.id, id)).toBe(true);
    await writeReport(user.id, id);
    expect((await getConversation(user.id, id))?.status).toBe("done");
  });
});
