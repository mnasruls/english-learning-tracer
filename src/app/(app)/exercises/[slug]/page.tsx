import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuizForm } from "@/components/quiz-form";
import { WritingForm } from "@/components/writing-form";
import { requireUser } from "@/lib/auth/current-user";
import { getExercise } from "@/lib/exercises/queries";
import { toPublicQuestion } from "@/lib/exercises/quiz";
import { LEVEL_INFO } from "@/lib/levels";
import { submitQuiz, submitWriting } from "./actions";

// The AI check runs after a writing is submitted from this page.
export const maxDuration = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getExercise((await params).slug))?.title };
}

export default async function ExercisePage({ params }: Props) {
  const user = await requireUser();
  const exercise = await getExercise((await params).slug);
  if (!exercise) notFound();
  return (
    <>
      <div>
        <Link href={`/levels/${exercise.level}`} className="link">
          {LEVEL_INFO[exercise.level].label}
        </Link>
        <h1 className="mt-2">{exercise.title}</h1>
      </div>
      {exercise.type === "reading" && (
        <article className="card grid max-w-prose gap-3 text-lg leading-relaxed whitespace-pre-line">
          {exercise.content.text}
        </article>
      )}
      {exercise.type === "writing" ? (
        <>
          <p className="card max-w-prose text-lg">{exercise.content.prompt}</p>
          <WritingForm
            action={submitWriting.bind(null, exercise.slug)}
            draftKey={`draft:${user.id}:${exercise.slug}`}
            minWords={exercise.content.minWords}
            maxWords={exercise.content.maxWords}
            isCheckpoint={exercise.isCheckpoint}
          />
        </>
      ) : (
        <QuizForm
          action={submitQuiz.bind(null, exercise.slug)}
          questions={exercise.content.questions.map(toPublicQuestion)}
        />
      )}
    </>
  );
}
