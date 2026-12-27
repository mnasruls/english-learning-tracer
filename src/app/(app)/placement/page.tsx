import type { Metadata } from "next";
import Link from "next/link";
import { QuizForm } from "@/components/quiz-form";
import { requireUser } from "@/lib/auth/current-user";
import { placementBands } from "@/lib/exercises/placement-data";
import { toPublicQuestion } from "@/lib/exercises/quiz";
import { isLevel, LEVEL_INFO } from "@/lib/levels";
import { setLevel } from "../levels/[level]/actions";
import { submitPlacement } from "./actions";

export const metadata: Metadata = { title: "Find your level" };

type Search = Promise<Record<string, string | string[] | undefined>>;

export default async function PlacementPage({ searchParams }: { searchParams: Search }) {
  const user = await requireUser();
  const { level, correct } = await searchParams;
  const total = placementBands.reduce((n, b) => n + b.questions.length, 0);

  if (isLevel(level)) {
    return (
      <>
        <h1>Suggested level: {LEVEL_INFO[level].label}</h1>
        <p>
          You answered {Number(correct) || 0} of {total} questions correctly. This is only a starting point, and you can
          change it at any time.
        </p>
        <div className="flex flex-wrap gap-3">
          {level === user.currentLevel && user.placedAt ? (
            <Link href={`/levels/${level}`} className="btn">
              Start practising
            </Link>
          ) : (
            <form action={setLevel.bind(null, level)}>
              <button className="btn">Use this level</button>
            </form>
          )}
          <Link href="/levels" className="btn-quiet">
            Choose another
          </Link>
        </div>
      </>
    );
  }
  return (
    <>
      <div>
        <h1>Find your level</h1>
        <p className="text-muted">
          {total} questions, from easy to hard. If you do not know an answer, leave it empty. Guessing gives you the wrong
          level.
        </p>
      </div>
      <QuizForm
        action={submitPlacement}
        questions={placementBands.flatMap((b) => b.questions).map(toPublicQuestion)}
        submitLabel="See my level"
      />
    </>
  );
}
