"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { createReportAction } from "@/app/(app)/progress/actions";

/** Starts last week's report when the page is first opened in a new week. */
export function ReportLoader() {
  const [pending, start] = useTransition();
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [waiting, setWaiting] = useState(0);
  const started = useRef(false);

  const create = () =>
    start(async () => {
      const result = await createReportAction();
      setError(result.error);
      if (result.waiting) setWaiting((n) => n + 1);
    });

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    create();
  }, []);

  // Another tab is writing it: look again until this component is replaced by the report.
  useEffect(() => {
    if (!waiting) return;
    router.refresh();
    const timer = setTimeout(create, 3000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);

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
