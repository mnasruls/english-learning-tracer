"use client";

import { useActionState } from "react";
import { saveWord, type WordState } from "@/app/(app)/words/actions";

/** With `slug`, the example sentence is taken from that reading text. */
export function WordForm({ slug }: { slug?: string }) {
  const [state, action, pending] = useActionState<WordState, FormData>(saveWord, {});
  return (
    <form action={action} className="card grid gap-3 sm:grid-cols-2">
      {slug && <input type="hidden" name="slug" value={slug} />}
      <label className="grid gap-1 font-bold">
        Word or phrase
        <input name="word" className="input font-normal" maxLength={80} required autoCapitalize="none" />
      </label>
      <label className="grid gap-1 font-bold">
        Meaning
        <input name="meaning" className="input font-normal" maxLength={300} placeholder="In your own words" />
      </label>
      {!slug && (
        <label className="grid gap-1 font-bold sm:col-span-2">
          Example sentence
          <input name="example" className="input font-normal" maxLength={500} />
        </label>
      )}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button className="btn-quiet" disabled={pending}>
          {pending ? "Saving…" : "Save word"}
        </button>
        {state.saved && (
          <span role="status" className="text-good">
            Saved “{state.saved}”
          </span>
        )}
        {state.error && (
          <span role="alert" className="text-bad">
            {state.error}
          </span>
        )}
      </div>
    </form>
  );
}

export function SaveWordButton({ word, meaning, example }: { word: string; meaning: string; example: string }) {
  const [state, action, pending] = useActionState<WordState, FormData>(saveWord, {});
  if (state.saved) return <span className="text-sm text-good">Saved to your words</span>;
  return (
    <form action={action}>
      <input type="hidden" name="word" value={word} />
      <input type="hidden" name="meaning" value={meaning} />
      <input type="hidden" name="example" value={example} />
      <button className="min-h-9 text-sm font-bold text-accent" disabled={pending}>
        {state.error ?? (pending ? "Saving…" : "Save to my words")}
      </button>
    </form>
  );
}
