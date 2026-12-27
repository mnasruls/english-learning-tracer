"use server";

import { revalidatePath } from "next/cache";
import { toAiError } from "@/lib/ai/client";
import { requireUser } from "@/lib/auth/current-user";
import { createTips } from "@/lib/speech/tips";

export async function getTips(attemptId: number): Promise<{ error?: string }> {
  const user = await requireUser();
  try {
    await createTips(user, attemptId);
  } catch (error) {
    return { error: toAiError(error).message };
  }
  revalidatePath(`/history/${attemptId}`);
  return {};
}
