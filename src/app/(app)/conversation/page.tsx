import type { Metadata } from "next";
import Link from "next/link";
import { StartConversation } from "@/components/start-conversation";
import { requireUser } from "@/lib/auth/current-user";
import { listConversations } from "@/lib/conversation/queries";
import { SCENARIOS } from "@/lib/conversation/scenarios";
import { formatDate } from "@/lib/dates";
import { LEVEL_INFO } from "@/lib/levels";

export const metadata: Metadata = { title: "Conversation" };

const STATUS = { active: "Continue", pending: "Checking", done: "See report", failed: "Report failed" };

export default async function ConversationsPage() {
  const user = await requireUser();
  const list = await listConversations(user.id);
  return (
    <>
      <div>
        <h1>Conversation</h1>
        <p className="text-muted">Talk with an AI partner by typing or speaking, then get an honest report.</p>
      </div>
      <StartConversation
        current={user.currentLevel}
        scenarios={SCENARIOS.map(({ id, level, title }) => ({ id, level, title }))}
      />
      {list.length > 0 && (
        <section className="grid gap-2">
          <h2>Your conversations</h2>
          <ul className="card divide-y divide-line py-1! sm:py-1!">
            {list.map((c) => (
              <li key={c.id}>
                <Link href={`/conversation/${c.id}`} className="flex min-h-14 items-center gap-3 py-2 hover:text-accent">
                  <span className="flex-1">
                    <span className="block font-bold">{c.title}</span>
                    <span className="block text-sm text-muted">
                      {LEVEL_INFO[c.level].label}, {formatDate(c.startedAt, user.timezone)}, {c.count}{" "}
                      {c.count === 1 ? "message" : "messages"}
                    </span>
                  </span>
                  <span className="font-bold">{STATUS[c.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
