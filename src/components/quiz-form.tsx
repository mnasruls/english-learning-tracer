"use client";

import { useActionState, useRef } from "react";
import type { PublicQuestion } from "@/lib/exercises/quiz";
import { QuestionFields } from "./question-fields";

type State = { error?: string };
type Action = (previous: State, form: FormData) => Promise<State>;

export function QuizForm({
  action,
  questions,
  submitLabel = "Check my answers",
}: {
  action: Action;
  questions: PublicQuestion[];
  submitLabel?: string;
}) {
  const submissionId = useRef<string>(undefined);
  const [state, formAction, pending] = useActionState<State, FormData>((previous, form) => {
    submissionId.current ??= crypto.randomUUID();
    form.set("submissionId", submissionId.current);
    return action(previous, form);
  }, {});

  return (
    <form
      action={formAction}
      className="grid gap-4"
      onSubmit={(event) => {
        const answered = new FormData(event.currentTarget);
        const missing = questions.filter((_, i) => !answered.has(`q${i}`)).length;
        if (missing && !confirm(`${missing} not answered yet. Check anyway?`)) event.preventDefault();
      }}
    >
      <QuestionFields questions={questions} />
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
      <button className="btn justify-self-start" disabled={pending}>
        {pending ? "Checking…" : submitLabel}
      </button>
    </form>
  );
}
