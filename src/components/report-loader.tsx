"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createReportAction } from "@/app/(app)/progress/actions";

/** Starts last week's report when the page is first opened in a new week. */
export function ReportLoader() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const started = useRef(false);

  const create = () =>
    start(async () => {
      setError((await createReportAction()).error);
    });

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    create();
  }, []);

  if (error) {
    return (
      <div className="card grid justify-items-start gap-3" role="alert">
        <p>The weekly report could not be written. {error}</p>
        <button className="btn-quiet" onClick={create} disabled={pending}>
          {pending ? "Writing…" : "Try again"}
        </button>
      </div>
    );
  }
  return (
    <p className="card" role="status">
      <strong>Writing your weekly report…</strong> This usually takes less than a minute.
    </p>
  );
}
