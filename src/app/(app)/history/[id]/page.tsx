import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssessmentView } from "@/components/assessment-view";
import { CheckStatus } from "@/components/check-status";
import { ClearDraft } from "@/components/clear-draft";
import { DictationResult } from "@/components/dictation-result";
import { LessonLinks } from "@/components/lesson-links";
import { QuizResult } from "@/components/quiz-result";
import { SpeakingResult } from "@/components/speaking-result";
import { AI_ERROR_TEXT } from "@/lib/ai/errors";
import { getAssessment } from "@/lib/ai/queries";
import { retryCheck } from "@/app/(app)/exercises/[slug]/actions";
import { checkStatus } from "@/lib/ai/check-status";
import { requireUser } from "@/lib/auth/current-user";
import { formatDate } from "@/lib/dates";
import { getAttempt } from "@/lib/exercises/queries";
import { lessonsFor } from "@/lib/lessons";
import { LEVEL_INFO } from "@/lib/levels";
import { getPronunciation } from "@/lib/speech/tips";

// The AI check can be started again from this page.
export const maxDuration = 300;

export const metadata: Metadata = { title: "Result" };

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const row = await getAttempt(user.id, Number((await params).id));
  if (!row) notFound();
  const { attempt, exercise } = row;
  const { answer } = attempt;
  const assessment = answer.kind === "writing" ? await getAssessment({ attemptId: attempt.id }) : undefined;
  const spoken = answer.kind === "speaking" ? await getPronunciation(user.id, attempt.id) : undefined;
  const status = checkStatus(attempt);

  return (
    <>
      <div>
        <p className="text-muted">
          {LEVEL_INFO[exercise.level].label}, {formatDate(attempt.submittedAt, user.timezone)}
        </p>
        <h1>{exercise.title}</h1>
        <LessonLinks lessons={lessonsFor(exercise.slug)} />
      </div>
      {answer.kind === "quiz" && (
        <>
          <p className="text-3xl font-bold">
            {answer.result.filter((r) => r.chosen === r.answer).length} of {answer.result.length} correct
          </p>
          <QuizResult items={answer.result} />
        </>
      )}
      {answer.kind === "dictation" && (
        <>
          <p className="text-3xl font-bold">{attempt.score}% of the words correct</p>
          <DictationResult items={answer.result} />
        </>
      )}
      {spoken && <SpeakingResult result={spoken} />}
      {answer.kind === "writing" && (
        <>
          <ClearDraft draftKey={`draft:${user.id}:${exercise.slug}`} text={answer.text} />
          {assessment ? (
            <AssessmentView text={answer.text} assessment={assessment} />
          ) : (
            <>
              <CheckStatus
                what="writing"
                retry={retryCheck.bind(null, attempt.id)}
                status={status}
                message={attempt.error ? AI_ERROR_TEXT[attempt.error] : "The check did not finish."}
              />
              <section className="grid gap-2">
                <h2>Your text ({attempt.wordCount} words)</h2>
                <p className="card max-w-prose leading-relaxed whitespace-pre-line">{answer.text}</p>
              </section>
            </>
          )}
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
