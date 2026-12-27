"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { SubmitButton } from "./submit-button";

export function CheckStatus({
  retry,
  what,
  status,
  message,
}: {
  retry: () => Promise<void>;
  what: string;
  status: "running" | "failed";
  message: string;
}) {
  const router = useRouter();
  useEffect(() => {
    if (status !== "running") return;
    const timer = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(timer);
  }, [status, router]);

  if (status === "running") {
    return (
      <p className="card" role="status">
        <strong>Checking your {what}…</strong> This usually takes less than a minute. You can leave this page and come
        back; the result will be in your history.
      </p>
    );
  }
  return (
    <div className="card grid justify-items-start gap-3" role="alert">
      <p>{message}</p>
      <form action={retry}>
        <SubmitButton pendingText="Starting…">Check again</SubmitButton>
      </form>
    </div>
  );
}
