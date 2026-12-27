import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClearDraft } from "@/components/clear-draft";
import { QuizResult } from "@/components/quiz-result";
import { requireUser } from "@/lib/auth/current-user";
import { formatDate } from "@/lib/dates";
import { getAttempt } from "@/lib/exercises/queries";
import { LEVEL_INFO } from "@/lib/levels";

export const metadata: Metadata = { title: "Result" };

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const row = await getAttempt(user.id, Number((await params).id));
  if (!row) notFound();
  const { attempt, exercise } = row;
  const { answer } = attempt;

  return (
    <>
      <div>
        <p className="text-muted">
          {LEVEL_INFO[exercise.level].label}, {formatDate(attempt.submittedAt, user.timezone)}
        </p>
        <h1>{exercise.title}</h1>
      </div>
      {answer.kind === "quiz" && (
        <>
          <p className="text-3xl font-bold">
            {answer.result.filter((r) => r.chosen === r.answer).length} of {answer.result.length} correct
          </p>
          <QuizResult items={answer.result} />
        </>
      )}
      {answer.kind === "writing" && (
        <>
          <ClearDraft draftKey={`draft:${user.id}:${exercise.slug}`} text={answer.text} />
          <section className="grid gap-2">
            <h2>Your text ({attempt.wordCount} words)</h2>
            <p className="card max-w-prose leading-relaxed whitespace-pre-line">{answer.text}</p>
          </section>
        </>
      )}
      <div className="flex flex-wrap gap-3">
        <Link href={`/levels/${exercise.level}`} className="btn">
          More exercises
        </Link>
        {exercise.isActive && (
          <Link href={`/exercises/${exercise.slug}`} className="btn-quiet">
            Do it again
          </Link>
        )}
      </div>
    </>
  );
}
