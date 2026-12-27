import { asc, eq } from "drizzle-orm";
import { getDb } from "../../db";
import { assessments, mistakes } from "../../db/schema";

export async function getAssessment(source: { attemptId: number } | { conversationId: number }) {
  const db = getDb();
  const [assessment] = await db.select().from(assessments).where(
      "attemptId" in source
        ? eq(assessments.attemptId, source.attemptId)
        : eq(assessments.conversationId, source.conversationId),
    );
  if (!assessment) return undefined;
  const list = await db
    .select()
    .from(mistakes)
    .where(eq(mistakes.assessmentId, assessment.id))
    .orderBy(asc(mistakes.id));
  return { ...assessment, mistakes: list };
}
