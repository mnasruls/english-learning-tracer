"use client";

import { useActionState } from "react";
import { createQuizAction } from "@/app/(app)/mistakes/actions";

export function CreateQuiz() {
  const [state, action, pending] = useActionState(createQuizAction, {});
  return (
    <form action={action} className="grid justify-items-start gap-2">
      <button className="btn-quiet" disabled={pending}>
        {pending ? "Writing your quiz…" : "Make a quiz from my mistakes"}
      </button>
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
