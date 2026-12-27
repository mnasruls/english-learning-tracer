"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireUser } from "@/lib/auth/current-user";
import { ChatError, removeUnanswered, startConversation } from "@/lib/conversation/chat";
import { getConversation } from "@/lib/conversation/queries";
import { claimReport, writeReport } from "@/lib/conversation/report";
import { MIN_USER_MESSAGES } from "@/lib/conversation/scenarios";

export async function startAction(_previous: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const user = await requireUser();
  let id: number;
  try {
    id = await startConversation(user.id, {
      scenario: String(form.get("scenario") ?? ""),
      topic: String(form.get("topic") ?? ""),
      level: user.currentLevel,
      mode: form.get("mode") === "as_i_go" ? "as_i_go" : "at_end",
    });
  } catch (error) {
    if (error instanceof ChatError) return { error: error.message };
    throw error;
  }
  redirect(`/conversation/${id}`);
}

export async function finishConversation(id: number) {
  const user = await requireUser();
  const conversation = await getConversation(user.id, id);
  const said = conversation?.messages.filter((m) => m.role === "user").length ?? 0;
  if (said >= MIN_USER_MESSAGES && (await claimReport(user.id, id))) {
    after(() => writeReport(user.id, id));
  }
  redirect(`/conversation/${id}`);
}

export async function removeMessage(id: number) {
  const user = await requireUser();
  await removeUnanswered(user.id, id);
}
