import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuizForm } from "@/components/quiz-form";
import { QuizResult } from "@/components/quiz-result";
import { CATEGORY_LABELS } from "@/lib/ai/assessment-schema";
import { requireUser } from "@/lib/auth/current-user";
import { toPublicQuestion } from "@/lib/exercises/quiz";
import { getQuiz } from "@/lib/mistake-quiz/quiz";
import { explainAction, reportAction, submitQuizAction } from "../actions";

// The AI can explain an answer from this page.
export const maxDuration = 300;

export const metadata: Metadata = { title: "Practise my mistakes" };

export default async function MistakeQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const quiz = await getQuiz(user.id, Number((await params).id));
  if (!quiz) notFound();
  const { result, reported } = quiz;
  const counted = result?.filter((_, i) => !reported.includes(i));
  return (
    <>
      <div>
        <p className="text-muted">Practise my mistakes</p>
        <h1>{CATEGORY_LABELS[quiz.category]}</h1>
      </div>
      <p className="card max-w-prose">{quiz.rule}</p>
      {result && counted ? (
        <>
          <p className="text-3xl font-bold">
            {counted.filter((r) => r.chosen === r.answer).length} of {counted.length} correct
          </p>
          <QuizResult
            items={result}
            reported={reported}
            onReport={reportAction.bind(null, quiz.id)}
            onExplain={explainAction.bind(null, quiz.id)}
          />
          <p className="text-muted">
            The AI wrote these questions, so one can be wrong. Report it and it will not count.
          </p>
          <Link href="/progress" className="btn justify-self-start">
            Back to progress
          </Link>
        </>
      ) : (
        <QuizForm action={submitQuizAction.bind(null, quiz.id)} questions={quiz.questions.map(toPublicQuestion)} />
      )}
    </>
  );
}
