import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db";
import { progressReports } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/sessions";
import { syncContent } from "@/lib/exercises/content";
import { loadProgress, nextCheckpoint } from "@/lib/progress/queries";
import { createWeeklyReport, getLatestReport, lastWeek } from "@/lib/progress/report";
import type { Report } from "@/lib/progress/report-schema";
import { checkpointDue, computeStats, suggestNextLevel, trendOf } from "@/lib/progress/stats";
import { dayKey, weekStart } from "@/lib/progress/time";
import { makeUser, resetDb } from "./helpers";
import { startAiStub, type StubReply } from "./support/ai-stub";
import { seedWriting } from "./support/seed-progress";

const NOW = new Date("2026-03-11T05:00:00Z"); // Wednesday
const TODAY = "2026-03-11";
const report: Report = {
  summary: "You wrote one text.",
  improved: [],
  not_improved: ["Grammar is steady."],
  repeated_mistake: null,
  exercises: [
    { slug: "beginner-past-simple", reason: "Verbs" },
    { slug: "does-not-exist", reason: "Invented" },
  ],
};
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
  next = { json: report };
  stub.requests.length = 0;
});
afterAll(async () => {
  await stub.close();
  await closeDb();
});

describe("days and weeks", () => {
  it("follow the user's timezone", () => {
    const late = new Date("2026-03-08T20:00:00Z"); // Sunday in London, Monday in Jakarta
    expect(dayKey(late, "Europe/London")).toBe("2026-03-08");
    expect(dayKey(late, "Asia/Jakarta")).toBe("2026-03-09");
    expect(lastWeek(late, "Europe/London").start).toBe("2026-02-23");
    expect(lastWeek(late, "Asia/Jakarta")).toEqual({ start: "2026-03-02", end: "2026-03-08" });
  });

  it("start on Monday", () => {
    expect(["2026-03-08", "2026-03-09", "2026-03-15"].map(weekStart)).toEqual([
      "2026-03-02",
      "2026-03-09",
      "2026-03-09",
    ]);
  });
});

describe("trends", () => {
  it("need enough data and a real change", () => {
    expect(trendOf([9, 9], [5, 5, 5])).toBe("not_enough_data");
    expect(trendOf([6, 6, 6], [5, 5, 5])).toBe("improving");
    expect(trendOf([5, 6, 5], [5, 5, 5])).toBe("steady");
    expect(trendOf([4, 4, 4], [5, 5, 5])).toBe("declining");
  });

  it("compare the last 4 weeks with the 4 weeks before", async () => {
    for (const days of [1, 5, 27]) await seedWriting(user.id, days, 7, { categories: ["tense"], now: NOW });
    for (const days of [28, 40, 55]) {
      await seedWriting(user.id, days, 5, { categories: ["tense", "article"], now: NOW });
    }
    await seedWriting(user.id, 56, 18, { now: NOW });
    const stats = computeStats(await loadProgress(user.id), TODAY, user.timezone);
    expect(stats.writings).toEqual({ recent: 3, previous: 3 });
    expect(stats.skills.grammar).toEqual({ recent: 7, previous: 5, trend: "improving" });
    expect(stats.mistakesPer100Words).toEqual({ recent: 1, previous: 2 });
    expect(stats.topMistakes).toEqual([{ category: "tense", count: 3, recent: 1, previous: 1 }]);
    expect(stats).toMatchObject({ activeDays: 3, wordsWritten: 300 });
  });

  it("never compare scores from two rubric versions", async () => {
    for (const days of [30, 31, 32]) await seedWriting(user.id, days, 3, { now: NOW });
    for (const days of [1, 2, 3]) await seedWriting(user.id, days, 9, { now: NOW, rubricVersion: 2 });
    const stats = computeStats(await loadProgress(user.id), TODAY, user.timezone);
    expect(stats.skills.grammar.trend).toBe("not_enough_data");
  });
});

describe("checkpoints", () => {
  it("are due every 28 days and take turns", async () => {
    expect((await nextCheckpoint(user.id, "beginner"))?.slug).toBe("beginner-last-weekend");
    await seedWriting(user.id, 20, 8, { slug: "beginner-last-weekend", now: NOW });
    const { writings } = await loadProgress(user.id);
    expect(checkpointDue([], TODAY, user.timezone)).toBe(true);
    expect(checkpointDue(writings, TODAY, user.timezone)).toBe(false);
    expect(checkpointDue(writings, "2026-03-20", user.timezone)).toBe(true);
    expect((await nextCheckpoint(user.id, "beginner"))?.slug).toBe("beginner-my-last-holiday");
  });

  it("suggest the next level after two good ones", async () => {
    await seedWriting(user.id, 40, 8, { slug: "beginner-last-weekend", now: NOW });
    expect(suggestNextLevel("beginner", (await loadProgress(user.id)).writings)).toBeUndefined();
    await seedWriting(user.id, 10, 8, { slug: "beginner-my-last-holiday", now: NOW });
    const { writings } = await loadProgress(user.id);
    expect(suggestNextLevel("beginner", writings)).toBe("intermediate");
    expect(suggestNextLevel("intermediate", writings)).toBeUndefined();
  });
});

describe("weekly report", () => {
  it("is created once, and invented exercises are removed", async () => {
    await seedWriting(user.id, 5, 7, { now: NOW, categories: ["tense"] }); // Friday last week
    const results = await Promise.all([createWeeklyReport(user, NOW), createWeeklyReport(user, NOW)]);
    expect(results.sort()).toEqual(["created", "exists"]);
    expect(await createWeeklyReport(user, NOW)).toBe("exists");
    expect(stub.requests).toHaveLength(1);
    const saved = await getLatestReport(user.id);
    expect(saved?.weekStart).toBe("2026-03-02");
    expect(saved?.report.exercises.map((e) => e.slug)).toEqual(["beginner-past-simple"]);
    expect(String(stub.requests[0]?.messages[0]?.content)).toContain('"not_enough_data"');
  });

  it("is skipped without activity", async () => {
    await seedWriting(user.id, 20, 7, { now: NOW });
    expect(await createWeeklyReport(user, NOW)).toBe("nothing_to_report");
    expect(stub.requests).toHaveLength(0);
  });

  it("can be tried again after an error", async () => {
    await seedWriting(user.id, 5, 7, { now: NOW });
    next = { stop_reason: "refusal", json: {} };
    expect(await createWeeklyReport(user, NOW)).toBe("refused");
    expect(await getDb().$count(progressReports)).toBe(0);
    next = { json: report };
    expect(await createWeeklyReport(user, NOW)).toBe("created");
  });
});
