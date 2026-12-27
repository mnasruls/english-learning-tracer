"use client";

import { useActionState } from "react";

export function TipsButton({ action }: { action: () => Promise<{ error?: string }> }) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form action={run} className="grid justify-items-start gap-2">
      <button className="btn-quiet" disabled={pending}>
        {pending ? "Writing tips…" : "Get tips for my weak sounds"}
      </button>
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
