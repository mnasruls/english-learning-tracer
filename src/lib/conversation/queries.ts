import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../../db";
import { conversations, messages } from "../../db/schema";

/** Always filtered by user. */
export async function getConversation(userId: number, id: number) {
  if (!Number.isInteger(id) || id < 1 || id > 2 ** 31 - 1) return undefined;
  const db = getDb();
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)));
  if (!conversation) return undefined;
  const list = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.id));
  return { ...conversation, messages: list };
}
export type Conversation = NonNullable<Awaited<ReturnType<typeof getConversation>>>;

export async function listConversations(userId: number) {
  return getDb()
    .select({
      id: conversations.id,
      title: conversations.title,
      level: conversations.level,
      status: conversations.status,
      startedAt: conversations.startedAt,
      count: sql<number>`(select count(*)::int from ${messages}
        where ${messages.conversationId} = ${conversations.id} and ${messages.role} = 'user')`,
    })
    .from(conversations)
    .where(eq(conversations.userId, userId))
    .orderBy(desc(conversations.id))
    .limit(30);
}
