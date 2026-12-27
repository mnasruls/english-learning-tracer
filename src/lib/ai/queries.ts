import { asc, eq } from "drizzle-orm";
import { getDb } from "../../db";
import { assessments, mistakes } from "../../db/schema";

export async function getAssessment(attemptId: number) {
  const db = getDb();
  const [assessment] = await db.select().from(assessments).where(eq(assessments.attemptId, attemptId));
  if (!assessment) return undefined;
  const list = await db
    .select()
    .from(mistakes)
    .where(eq(mistakes.assessmentId, assessment.id))
    .orderBy(asc(mistakes.id));
  return { ...assessment, mistakes: list };
}
