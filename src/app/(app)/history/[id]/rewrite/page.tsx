import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { submitRewrite } from "@/app/(app)/exercises/[slug]/actions";
import { MarkedText } from "@/components/marked-text";
import { WritingForm } from "@/components/writing-form";
import { locateMistakes } from "@/lib/ai/mistakes";
import { getAssessment } from "@/lib/ai/queries";
import { requireUser } from "@/lib/auth/current-user";
import { rewriteDraftKey } from "@/lib/exercises/draft";
import { getAttempt } from "@/lib/exercises/queries";

// The AI check runs after a rewrite is submitted from this page.
export const maxDuration = 300;

export const metadata: Metadata = { title: "Fix my text" };

export default async function RewritePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const row = await getAttempt(user.id, Number((await params).id));
  if (!row || row.attempt.answer.kind !== "writing" || !("prompt" in row.exercise.content)) notFound();
  const { attempt, exercise } = row;
  const { text } = row.attempt.answer;
  const assessment = await getAssessment({ attemptId: attempt.id });
  if (!assessment) redirect(`/history/${attempt.id}`);
  const mistakes = locateMistakes(text, assessment.mistakes);
  const { prompt, minWords, maxWords } = row.exercise.content;

  return (
    <>
      <div>
        <Link href={`/history/${attempt.id}`} className="link">
          Back to the feedback
        </Link>
        <h1 className="mt-2">Fix my text: {exercise.title}</h1>
      </div>
      <p className="card max-w-prose">{prompt}</p>
      <section className="grid gap-2">
        <h2>Your last version</h2>
        <p className="card max-w-prose leading-relaxed whitespace-pre-line">
          <MarkedText text={text} mistakes={mistakes} />
        </p>
      </section>
      {mistakes.length > 0 && (
        <section className="grid gap-2">
          <h2>What to fix</h2>
          <p className="text-muted">Try to correct each one yourself before you look at the answer.</p>
          <ol className="card divide-y divide-line py-1! sm:py-1!">
            {mistakes.map((m, i) => (
              <li key={m.id} className="grid gap-1 py-3">
                <p className="font-bold">
                  <span className="mr-2 font-normal text-muted">{i + 1}.</span>
                  {m.original}
                </p>
                <details>
                  <summary className="text-sm font-bold text-accent">Show the answer</summary>
                  <p className="mt-1 font-bold text-good">{m.correction || "(remove)"}</p>
                  <p>{m.explanation}</p>
                </details>
              </li>
            ))}
          </ol>
        </section>
      )}
      <WritingForm
        action={submitRewrite.bind(null, attempt.id)}
        draftKey={rewriteDraftKey(user.id, attempt.id)}
        minWords={minWords}
        maxWords={maxWords}
        isCheckpoint={false}
        initialText={text}
      />
    </>
  );
}
