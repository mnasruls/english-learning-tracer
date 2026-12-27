import type { Metadata } from "next";
import Link from "next/link";
import { ReviewCard } from "@/components/review-card";
import { requireUser } from "@/lib/auth/current-user";
import { countDue, GRADES, nextDueWord } from "@/lib/words/review";

export const metadata: Metadata = { title: "Review words" };

export default async function ReviewPage() {
  const user = await requireUser();
  const [word, due] = await Promise.all([nextDueWord(user.id), countDue(user.id)]);
  if (!word) {
    return (
      <>
        <h1>All words reviewed</h1>
        <p>Words you found hard come back in a few minutes. The others come back in a few days.</p>
        <Link href="/words" className="btn justify-self-start">
          Back to my words
        </Link>
      </>
    );
  }
  return (
    <>
      <div>
        <h1>Review words</h1>
        <p className="text-muted">{due} left</p>
      </div>
      <ReviewCard
        key={`${word.id}-${word.due.getTime()}`}
        word={{ id: word.id, word: word.word, meaning: word.meaning, example: word.example, due: word.due.toISOString() }}
        grades={GRADES.map(({ grade, label }) => ({ grade, label }))}
      />
    </>
  );
}
