import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DictationForm } from "@/components/dictation-form";
import { LessonLinks } from "@/components/lesson-links";
import { QuizForm } from "@/components/quiz-form";
import { SpeakingForm } from "@/components/speaking-form";
import { WordForm } from "@/components/word-form";
import { WritingForm } from "@/components/writing-form";
import { requireUser } from "@/lib/auth/current-user";
import { getExercise } from "@/lib/exercises/queries";
import { toPublicQuestion } from "@/lib/exercises/quiz";
import { lessonsFor } from "@/lib/lessons";
import { LEVEL_INFO } from "@/lib/levels";
import { submitDictation, submitQuiz, submitSpeaking, submitWriting } from "./actions";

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
        <LessonLinks lessons={lessonsFor(exercise.slug)} />
      </div>
      {exercise.type === "reading" && (
        <article className="card grid max-w-prose gap-3 text-lg leading-relaxed whitespace-pre-line">
          {exercise.content.text}
        </article>
      )}
      {exercise.type === "reading" && (
        <details>
          <summary className="link">Save a word from this text</summary>
          <div className="mt-3">
            <WordForm slug={exercise.slug} />
          </div>
        </details>
      )}
      {exercise.type === "similar_sounds" && <p className="card max-w-prose">{exercise.content.tip}</p>}
      {(exercise.type === "read_aloud" || exercise.type === "similar_sounds") && (
        <SpeakingForm
          slug={exercise.slug}
          items={exercise.content.items}
          save={submitSpeaking.bind(null, exercise.slug)}
        />
      )}
      {exercise.type === "dictation" && (
        <DictationForm
          slug={exercise.slug}
          count={exercise.content.items.length}
          action={submitDictation.bind(null, exercise.slug)}
        />
      )}
      {exercise.type === "writing" && (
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
      )}
      {"questions" in exercise.content && (
        <QuizForm
          action={submitQuiz.bind(null, exercise.slug)}
          questions={exercise.content.questions.map(toPublicQuestion)}
        />
      )}
    </>
  );
}
