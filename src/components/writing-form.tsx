"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { countWords } from "@/lib/count-words";

type State = { error?: string };

export function WritingForm({
  action,
  draftKey,
  minWords,
  maxWords,
  isCheckpoint,
  initialText = "",
}: {
  action: (previous: State, form: FormData) => Promise<State>;
  draftKey: string;
  minWords: number;
  maxWords: number;
  isCheckpoint: boolean;
  initialText?: string;
}) {
  const submissionId = useRef<string>(undefined);
  const [text, setText] = useState(initialText);
  const [state, formAction, pending] = useActionState<State, FormData>(async (previous, form) => {
    submissionId.current ??= crypto.randomUUID();
    form.set("submissionId", submissionId.current);
    form.set("text", text);
    const next = await action(previous, form);
    return next;
  }, {});

  useEffect(() => {
    const draft = localStorage.getItem(draftKey);
    // The draft exists only in the browser, so it can only be read after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (draft) setText(draft);
  }, [draftKey]);

  function change(value: string) {
    setText(value);
    localStorage.setItem(draftKey, value);
  }

  const words = countWords(text);
  const hint =
    words < minWords ? `${minWords - words} more to reach the target` : words > maxWords ? "over the target" : "on target";

  return (
    <form action={formAction} className="grid gap-3">
      <label htmlFor="text" className="font-bold">
        Your text
      </label>
      <textarea
        id="text"
        className="input min-h-72 leading-relaxed"
        value={text}
        onChange={(event) => change(event.target.value)}
        // The app checks spelling, so the browser must not give the answers away.
        spellCheck={false}
        autoCorrect="off"
        lang="en"
        required
      />
      <p className="text-muted" aria-live="off">
        {words} {words === 1 ? "word" : "words"} (target {minWords}–{maxWords}, {hint}). Your draft is saved on this
        device.
      </p>
      {isCheckpoint && (
        <label className="flex items-start gap-3">
          <input type="checkbox" required className="mt-1 size-4 accent-accent" />
          <span>This is a checkpoint. I wrote it without a dictionary, a translator or any other help.</span>
        </label>
      )}
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
      <button className="btn justify-self-start" disabled={pending || words === 0}>
        {pending ? "Sending…" : "Submit"}
      </button>
    </form>
  );
}
