import type { Metadata } from "next";
import Link from "next/link";
import { ListenButton } from "@/components/listen-button";
import { SubmitButton } from "@/components/submit-button";
import { WordForm } from "@/components/word-form";
import { requireUser } from "@/lib/auth/current-user";
import { formatDate } from "@/lib/dates";
import { countDue, listWords } from "@/lib/words/review";
import { removeWord } from "./actions";

export const metadata: Metadata = { title: "Words" };

export default async function WordsPage() {
  const user = await requireUser();
  const [list, due] = await Promise.all([listWords(user.id), countDue(user.id)]);
  const now = new Date();
  return (
    <>
      <div>
        <h1>Words</h1>
        <p className="text-muted">The app shows each word again just before you would forget it.</p>
      </div>
      {due > 0 && (
        <Link href="/words/review" className="btn justify-self-start">
          Review {due} {due === 1 ? "word" : "words"}
        </Link>
      )}
      <WordForm />
      {list.length ? (
        <ul className="card divide-y divide-line py-1! sm:py-1!">
          {list.map((w) => (
            <li key={w.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
              <span className="min-w-48 flex-1">
                <strong className="block">{w.word}</strong>
                {w.meaning && <span className="block">{w.meaning}</span>}
                {w.example && <span className="block text-muted">{w.example}</span>}
                <span className="block text-sm text-muted">
                  {w.due <= now ? "Ready to review" : `Next review: ${formatDate(w.due, user.timezone)}`}
                </span>
              </span>
              <ListenButton source={{ text: w.word }} className="link min-h-10 text-sm" />
              <form action={removeWord.bind(null, w.id)}>
                <SubmitButton pendingText="Deleting…" className="min-h-10 text-sm font-bold text-bad">
                  Delete
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="card">No words yet. Add one here, from a reading text, or from an AI correction.</p>
      )}
    </>
  );
}
