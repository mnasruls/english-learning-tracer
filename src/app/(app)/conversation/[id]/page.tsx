import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssessmentView } from "@/components/assessment-view";
import { Chat } from "@/components/chat";
import { CheckStatus } from "@/components/check-status";
import { SpokenWords, wordLegend } from "@/components/spoken-words";
import { checkStatus } from "@/lib/ai/check-status";
import { AI_ERROR_TEXT } from "@/lib/ai/errors";
import { getAssessment } from "@/lib/ai/queries";
import { requireUser } from "@/lib/auth/current-user";
import { getConversation } from "@/lib/conversation/queries";
import { learnerText } from "@/lib/conversation/report";
import { LEVEL_INFO } from "@/lib/levels";
import { finishConversation } from "../actions";

export const metadata: Metadata = { title: "Conversation" };
// The report is written after the conversation is finished from this page.
export const maxDuration = 300;

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const conversation = await getConversation(user.id, Number((await params).id));
  if (!conversation) notFound();
  const { messages, status } = conversation;
  const heading = (
    <div>
      <p className="text-muted">{LEVEL_INFO[conversation.level].label}</p>
      <h1>{conversation.title}</h1>
    </div>
  );

  if (status === "active") {
    return (
      <>
        {heading}
        <Chat id={conversation.id} initial={messages.map(({ role, text }) => ({ role, text }))} />
      </>
    );
  }

  const assessment = status === "done" ? await getAssessment({ conversationId: conversation.id }) : undefined;
  const spoken = messages.flatMap((m) => (m.pronunciation ? [m.pronunciation] : []));
  return (
    <>
      {heading}
      {assessment ? (
        <AssessmentView text={learnerText(messages)} assessment={assessment} conversation />
      ) : (
        <CheckStatus
          what="conversation"
          retry={finishConversation.bind(null, conversation.id)}
          status={checkStatus(conversation)}
          message={conversation.error ? AI_ERROR_TEXT[conversation.error] : "The report did not finish."}
        />
      )}
      {assessment && spoken.length > 0 && (
        <section className="grid gap-3">
          <h2>Pronunciation</h2>
          {spoken.map((item, i) => (
            <div key={i} className="card">
              <SpokenWords item={item} />
            </div>
          ))}
          {wordLegend}
        </section>
      )}
      <details className="card">
        <summary className="font-bold">Full conversation</summary>
        <ol className="mt-3 grid gap-2">
          {messages.map((m) => (
            <li key={m.id} className="whitespace-pre-line">
              <strong>{m.role === "user" ? "You" : "Partner"}:</strong> {m.text}
            </li>
          ))}
        </ol>
      </details>
      <Link href="/conversation" className="btn justify-self-start">
        New conversation
      </Link>
    </>
  );
}
