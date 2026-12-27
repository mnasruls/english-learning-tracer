import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, getDb } from "@/db";
import { aiUsage, attempts } from "@/db/schema";
import { DAILY_LIMITS } from "@/lib/ai/kinds";
import type { SessionUser } from "@/lib/auth/sessions";
import { syncContent } from "@/lib/exercises/content";
import { getExercise, saveAttempt } from "@/lib/exercises/queries";
import { synthesize } from "@/lib/speech/azure";
import { compareDictation, gradeDictation, spellingMistakes } from "@/lib/speech/dictation";
import { overallScore, parseAzureResult, weakestSounds, wordStatus, type SpokenItem } from "@/lib/speech/pronunciation";
import { loadSpeechProgress, soundExercises } from "@/lib/speech/queries";
import { saveSpeaking } from "@/lib/speech/save";
import { createTips, getPronunciation } from "@/lib/speech/tips";
import { makeUser, resetDb } from "./helpers";
import { startAiStub } from "./support/ai-stub";

const current = vi.hoisted(() => ({ user: undefined as unknown }));
vi.mock("@/lib/auth/current-user", () => ({ getCurrentUser: async () => current.user }));

const word = (Word: string, AccuracyScore: number, ErrorType = "None", Phonemes: [string, number][] = []) => ({
  Word,
  PronunciationAssessment: { AccuracyScore, ErrorType },
  Phonemes: Phonemes.map(([Phoneme, score]) => ({
    Phoneme,
    PronunciationAssessment: { AccuracyScore: score },
  })),
});
const azureJson = JSON.stringify({
  RecognitionStatus: "Success",
  NBest: [
    {
      PronunciationAssessment: { AccuracyScore: 70, FluencyScore: 90, CompletenessScore: 80, PronScore: 76 },
      Words: [
        word("i", 95, "None", [["aɪ", 95]]),
        word("think", 40, "Mispronunciation", [["θ", 10], ["ɪ", 60], ["ŋ", 90], ["k", 90]]),
        word("the", 70, "None", [["ð", 60], ["ə", 85]]),
        { Word: "sink", PronunciationAssessment: { ErrorType: "Omission" } },
        word("um", 90, "Insertion"),
      ],
    },
  ],
});
const spoken: SpokenItem = parseAzureResult(azureJson, "I think the sink");

let stub: Awaited<ReturnType<typeof startAiStub>>;
let user: SessionUser;
beforeAll(async () => {
  stub = await startAiStub(() => ({ json: { tips: [{ sound: "/θ/", advice: "Tongue between teeth." }] } }));
  process.env.ANTHROPIC_BASE_URL = stub.url;
  process.env.ANTHROPIC_API_KEY = "test";
});
beforeEach(async () => {
  await resetDb();
  await syncContent();
  user = await makeUser();
  stub.requests.length = 0;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
afterAll(async () => {
  await stub.close();
  await closeDb();
});

describe("pronunciation", () => {
  it("marks each word from the Azure result", () => {
    expect(spoken.words.map((w) => [w.word, wordStatus(w)])).toEqual([
      ["i", "good"],
      ["think", "wrong"],
      ["the", "unclear"],
      ["sink", "skipped"],
      ["um", "extra"],
    ]);
    expect(overallScore(spoken)).toBe(76);
    expect(() => parseAzureResult('{"NBest":[]}', "x")).toThrow();
  });

  it("finds the weakest sounds, but only with enough examples", () => {
    expect(weakestSounds([spoken])).toEqual([]);
    const sounds = weakestSounds([spoken, spoken, spoken]);
    expect(sounds.map((s) => s.ipa)).toEqual(["θ", "ɪ", "ð"]);
    expect(sounds[0]).toMatchObject({ accuracy: 10, count: 3, words: ["think"] });
  });

  it("is saved, gives tips once, and feeds the progress page", async () => {
    const exercise = (await getExercise("intermediate-sounds-think-and-sink"))!;
    const id = await saveSpeaking(user.id, exercise, randomUUID(), [spoken, null, spoken, spoken]);
    expect((await getPronunciation(user.id, id))?.details.map((d) => d.text)).toEqual(["think", "mouth", "mouse"]);
    await createTips(user, id);
    await createTips(user, id);
    expect(stub.requests).toHaveLength(1);
    expect((await getPronunciation(user.id, id))?.tips?.tips).toHaveLength(1);

    const other = await makeUser("adik");
    expect(await getPronunciation(other.id, id)).toBeUndefined();

    const { sounds } = await loadSpeechProgress(user.id);
    expect(sounds[0]?.ipa).toBe("θ");
    expect((await soundExercises(["θ"])).get("θ")?.slug).toBe("intermediate-sounds-think-and-sink");
  });

  it("asks for no tips when every word is good", async () => {
    const good = { ...spoken, words: spoken.words.slice(0, 1) };
    const exercise = (await getExercise("beginner-read-food-words"))!;
    await createTips(user, await saveSpeaking(user.id, exercise, randomUUID(), [good]));
    expect(stub.requests).toHaveLength(0);
  });
});

describe("dictation", () => {
  it("ignores capitals and punctuation, but not spelling", () => {
    expect(gradeDictation(["Where is it, Tom?"], ["where is it tom"]).score).toBe(100);
    expect(gradeDictation(["It's late."], ["its late"]).score).toBe(50);
    expect(gradeDictation(["A b.", "C d."], ["a b"]).score).toBe(50);
  });

  it("lines up words after a missing or extra one", () => {
    const { words } = compareDictation("She is waiting for the bus", "She waitting for a the bus");
    expect(words.filter((w) => w.expected !== w.typed)).toEqual([
      { expected: "is", typed: null },
      { expected: "waiting", typed: "waitting" },
      { expected: null, typed: "a" },
    ]);
  });

  it("separates misspelled words from words that were heard wrongly", async () => {
    const { result, score } = gradeDictation(["My favourite colour is yellow."], ["My favorit colour was yelow"]);
    expect(spellingMistakes(result).map((m) => m.expected)).toEqual(["favourite", "yellow"]);
    const exercise = (await getExercise("beginner-dictation-daily-life"))!;
    const answer = { kind: "dictation" as const, result };
    await saveAttempt({ userId: user.id, exerciseId: exercise.id, submissionId: randomUUID(), answer, score });
    expect(await getDb().$count(attempts)).toBe(1);
    const { misspelled } = await loadSpeechProgress(user.id);
    expect(misspelled.map((m) => m.word).sort()).toEqual(["favourite", "yellow"]);
  });
});

describe("speech service", () => {
  const configure = (response: () => Response) => {
    vi.stubEnv("AZURE_SPEECH_KEY", "secret-key");
    vi.stubEnv("AZURE_SPEECH_REGION", "southeastasia");
    const fetchMock = vi.fn(async (..._args: unknown[]) => (void _args, response()));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };
  const token = async () => (await import("@/app/api/speech/token/route")).POST();

  it("gives a token to logged-in users only, never the key", async () => {
    const fetchMock = configure(() => new Response("short-token"));
    current.user = undefined;
    expect((await token()).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
    current.user = user;
    const body = await (await token()).text();
    expect(body).toContain("short-token");
    expect(body).not.toContain("secret-key");
  });

  it("enforces the daily limit, and does not count failures", async () => {
    current.user = user;
    configure(() => new Response("", { status: 500 }));
    expect((await token()).status).toBe(502);
    expect(await getDb().$count(aiUsage)).toBe(0);
    const rows = Array.from({ length: DAILY_LIMITS.recording }, () => ({
      userId: user.id,
      kind: "recording" as const,
    }));
    await getDb().insert(aiUsage).values(rows);
    expect((await token()).status).toBe(429);
  });

  it("escapes text for the voice request", async () => {
    const fetchMock = configure(() => new Response("mp3"));
    await synthesize('<break/> & "x"', true);
    const init = fetchMock.mock.calls[0]![1] as RequestInit;
    expect(init.body).not.toContain("<break");
    expect(init.body).toContain("-35%");
  });
});
