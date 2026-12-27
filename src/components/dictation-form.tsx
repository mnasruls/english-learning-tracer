"use client";

import { useActionState, useRef } from "react";
import { ListenButton } from "./listen-button";

type State = { error?: string };

export function DictationForm({
  slug,
  count,
  action,
}: {
  slug: string;
  count: number;
  action: (previous: State, form: FormData) => Promise<State>;
}) {
  const submissionId = useRef<string>(undefined);
  const [state, formAction, pending] = useActionState<State, FormData>((previous, form) => {
    submissionId.current ??= crypto.randomUUID();
    form.set("submissionId", submissionId.current);
    return action(previous, form);
  }, {});
  return (
    <form action={formAction} className="grid gap-4">
      <p className="text-muted">Listen as often as you like, and type what you hear.</p>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card grid gap-3">
          <label htmlFor={`a${i}`} className="font-bold">
            Sentence {i + 1}
          </label>
          <div className="flex flex-wrap gap-2">
            <ListenButton source={{ slug, item: i }} />
            <ListenButton source={{ slug, item: i }} slow />
          </div>
          <input
            id={`a${i}`}
            name={`a${i}`}
            className="input"
            maxLength={500}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
          />
        </div>
      ))}
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
      <button className="btn justify-self-start" disabled={pending}>
        {pending ? "Checking…" : "Check my answers"}
      </button>
    </form>
  );
}
