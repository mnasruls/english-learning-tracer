import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "../../src/db";
import { assessments, attempts, exercises, mistakes } from "../../src/db/schema";
import type { MistakeCategory } from "../../src/lib/ai/assessment-schema";
import { sampleAssessment } from "./ai-stub";

/** Adds one checked writing in the past. */
export async function seedWriting(
  userId: number,
  daysAgo: number,
  step: number,
  options: { slug?: string; categories?: MistakeCategory[]; rubricVersion?: number; now?: Date } = {},
) {
  const db = getDb();
  const submittedAt = new Date((options.now ?? new Date()).getTime() - daysAgo * 86_400_000);
  const slug = options.slug ?? "beginner-my-family";
  const [exercise] = await db.select().from(exercises).where(eq(exercises.slug, slug));
  const [attempt] = await db
    .insert(attempts)
    .values({
      userId,
      exerciseId: exercise!.id,
      submissionId: randomUUID(),
      answer: { kind: "writing", text: `A text from ${daysAgo} days ago about my family and my home.` },
      wordCount: 100,
      submittedAt,
    })
    .returning();
  const { mistakes: _unused, ...feedback } = sampleAssessment;
  void _unused;
  const [assessment] = await db
    .insert(assessments)
    .values({
      userId,
      attemptId: attempt!.id,
      grammar: step,
      vocabulary: step,
      clarity: Math.min(18, step + 1),
      task: Math.min(18, step + 1),
      feedback,
      model: "claude-opus-5-6",
      rubricVersion: options.rubricVersion ?? 1,
      inputTokens: 1,
      outputTokens: 1,
      createdAt: submittedAt,
    })
    .returning();
  const rows = (options.categories ?? []).map((category) => ({
    userId,
    assessmentId: assessment!.id,
    category,
    original: "I has",
    correction: "I have",
    explanation: "Use have with I.",
  }));
  if (rows.length) await db.insert(mistakes).values(rows);
}
