"use server";

import { revalidatePath } from "next/cache";
import { AI_ERROR_TEXT } from "@/lib/ai/errors";
import { requireUser } from "@/lib/auth/current-user";
import { createWeeklyReport } from "@/lib/progress/report";

/** `waiting`: another tab is writing the report, or has just finished it. */
export async function createReportAction(): Promise<{ error?: string; waiting?: boolean }> {
  const result = await createWeeklyReport(await requireUser());
  if (result === "created") revalidatePath("/progress");
  if (result === "exists") return { waiting: true };
  return result in AI_ERROR_TEXT ? { error: AI_ERROR_TEXT[result as keyof typeof AI_ERROR_TEXT] } : {};
}
