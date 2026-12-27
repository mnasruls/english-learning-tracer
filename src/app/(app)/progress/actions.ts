"use server";

import { revalidatePath } from "next/cache";
import { AI_ERROR_TEXT } from "@/lib/ai/errors";
import { requireUser } from "@/lib/auth/current-user";
import { createWeeklyReport } from "@/lib/progress/report";

/** Returns a message only when something went wrong. */
export async function createReportAction(): Promise<{ error?: string }> {
  const result = await createWeeklyReport(await requireUser());
  if (result === "created") revalidatePath("/progress");
  return result in AI_ERROR_TEXT ? { error: AI_ERROR_TEXT[result as keyof typeof AI_ERROR_TEXT] } : {};
}
