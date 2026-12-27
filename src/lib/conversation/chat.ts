import type Anthropic from "@anthropic-ai/sdk";
import { and, desc, eq, isNull, lt, or } from "drizzle-orm";
import { getDb } from "../../db";
import { conversations, messages } from "../../db/schema";
import { aiModel, getClient, readUsage, REFUSAL_FALLBACK, toAiError } from "../ai/client";
import { AiError } from "../ai/errors";
import { cancelUsage, reserveUsage, withUsage } from "../ai/usage";
import type { Level } from "../levels";
import type { SpokenItem } from "../speech/pronunciation";
import { getConversation, type Conversation } from "./queries";
import {
  conversationSystem,
  CUSTOM,
  MAX_USER_MESSAGES,
  SCENARIOS,
  type CorrectionMode,
} from "./scenarios";

const REPLY_TIMEOUT_MS = 120_000;

export class ChatError extends Error {}

export async function startConversation(
  userId: number,
  input: { scenario: string; topic?: string; level: Level; mode: CorrectionMode },
) {
  const topic = input.topic?.replace(/\s+/g, " ").trim().slice(0, 150);
  const known = SCENARIOS.find((s) => s.id === input.scenario);
  if (!known && (input.scenario !== CUSTOM || !topic)) throw new ChatError("Choose a situation or write a topic.");
  const scenario = known ?? {
    level: input.level,
    title: topic!,
    role: `a friendly partner who talks with the learner about a topic or situation they chose. Their topic, in their own words: "${topic}"`,
    opening: `Hi! You chose this topic: ${topic}. What would you like to say about it first?`,
  };
  return getDb().transaction(async (tx) => {
    const [conversation] = await tx
      .insert(conversations)
      .values({
        userId,
        level: scenario.level,
        title: scenario.title,
        correctionMode: input.mode,
        system: conversationSystem(scenario, input.mode),
      })
      .returning({ id: conversations.id });
    await tx
      .insert(messages)
      .values({ conversationId: conversation!.id, role: "assistant", text: scenario.opening });
    return conversation!.id;
  });
}

export type UserMessage = { text: string; inputMode: "text" | "voice"; pronunciation?: SpokenItem };

/**
 * Saves the user's message, or accepts a retry when the last one got no answer.
 * The row lock makes sure that two tabs cannot both speak at once.
 */
export async function takeTurn(userId: number, conversationId: number, message?: UserMessage) {
  const db = getDb();
  const earlier = await db.$count(
    messages,
    and(eq(messages.conversationId, conversationId), eq(messages.role, "user")),
  );
  // A conversation counts towards the daily limit from its first message.
  const reservation = message && earlier === 0 ? await reserveUsage(userId, "conversation") : undefined;
  try {
    await db.transaction(async (tx) => {
      const [conversation] = await tx
        .select()
        .from(conversations)
        .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
        .for("update");
      if (conversation?.status !== "active") throw new ChatError("This conversation is finished.");
      const started = conversation.replyStartedAt?.getTime() ?? 0;
      if (Date.now() - started < REPLY_TIMEOUT_MS) throw new ChatError("Wait for the reply first.");

      const [last] = await tx
        .select({ role: messages.role })
        .from(messages)
        .where(eq(messages.conversationId, conversationId))
        .orderBy(desc(messages.id))
        .limit(1);
      if (message) {
        if (last?.role === "user") throw new ChatError("Your last message has no reply yet. Try it again first.");
        if (earlier >= MAX_USER_MESSAGES) throw new ChatError("This conversation is full. Finish it to get your report.");
        await tx.insert(messages).values({ conversationId, role: "user", ...message });
      } else if (last?.role !== "user") {
        throw new ChatError("There is nothing to try again.");
      }
      await tx
        .update(conversations)
        .set({ replyStartedAt: new Date() })
        .where(eq(conversations.id, conversationId));
    });
  } catch (error) {
    if (reservation) await cancelUsage(reservation);
    throw error;
  }
}

/** Earlier AI answers go back exactly as they came, including their thinking blocks. */
export function toApiMessages(list: Conversation["messages"]): Anthropic.Beta.BetaMessageParam[] {
  const history = list.map((m) => ({
    role: m.role,
    content: (m.content as Anthropic.Beta.BetaContentBlockParam[] | null) ?? m.text,
  }));
  // The API needs a user message first, but here the AI opens the conversation.
  return [{ role: "user", content: "(The learner is here. Start the conversation.)" }, ...history];
}

/** Streams the reply through `onText` and saves it. Call `takeTurn` first. */
export async function reply(userId: number, conversationId: number, onText: (text: string) => void) {
  const db = getDb();
  try {
    const conversation = await getConversation(userId, conversationId);
    if (!conversation) throw new ChatError("Conversation not found");
    const { message, text } = await withUsage(userId, "reply", async () => {
      const stream = getClient().beta.messages.stream({
        model: aiModel(),
        max_tokens: 4000,
        system: conversation.system,
        messages: toApiMessages(conversation.messages),
        cache_control: { type: "ephemeral" },
        output_config: { effort: "low" },
        ...REFUSAL_FALLBACK,
      });
      stream.on("text", onText);
      const message = await stream.finalMessage();
      if (message.stop_reason === "refusal") throw new AiError("refused", true);
      const text = message.content
        .flatMap((b) => (b.type === "text" ? [b.text] : []))
        .join("")
        .trim();
      if (message.stop_reason !== "end_turn" || !text) throw new AiError("invalid", true);
      return { message, text, usage: readUsage(message) };
    });
    await db
      .insert(messages)
      .values({ conversationId, role: "assistant", text, content: message.content as unknown[] });
    return text;
  } catch (error) {
    throw error instanceof ChatError ? error : toAiError(error);
  } finally {
    await db.update(conversations).set({ replyStartedAt: null }).where(eq(conversations.id, conversationId));
  }
}

/** Takes back the last message when it got no reply, for example because the AI refused it. */
export async function removeUnanswered(userId: number, conversationId: number) {
  const db = getDb();
  await db.transaction(async (tx) => {
    const stale = new Date(Date.now() - REPLY_TIMEOUT_MS);
    const [conversation] = await tx
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.userId, userId),
          eq(conversations.status, "active"),
          or(isNull(conversations.replyStartedAt), lt(conversations.replyStartedAt, stale)),
        ),
      )
      .for("update");
    if (!conversation) return;
    const [last] = await tx
      .select({ id: messages.id, role: messages.role })
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.id))
      .limit(1);
    if (last?.role === "user") await tx.delete(messages).where(eq(messages.id, last.id));
  });
}
