"use client";

import { useState, useTransition } from "react";
import type { ExplainLanguage, Explanation } from "@/lib/explain/explain-schema";

export type ExplainState = { explanation?: Explanation; error?: string };

const BUTTONS: { language: ExplainLanguage; label: string; pending: string }[] = [
  { language: "en", label: "Explain my mistake", pending: "Explaining…" },
  { language: "id", label: "Jelaskan dalam bahasa Indonesia", pending: "Sedang menjelaskan…" },
];

export function ExplainButton({
  action,
  question,
}: {
  action: (language: ExplainLanguage) => Promise<ExplainState>;
  question: number;
}) {
  const [shown, setShown] = useState<ExplainState & { language?: ExplainLanguage }>({});
  const [asked, setAsked] = useState<ExplainLanguage>();
  const [pending, start] = useTransition();

  function ask(language: ExplainLanguage) {
    setAsked(language);
    start(async () => {
      const result = await action(language).catch(() => ({ error: "No connection. Try again." }));
      setShown({ ...result, language });
    });
  }

  const { explanation, language } = shown;
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-x-5">
        {BUTTONS.filter((b) => !explanation || b.language !== language).map((b) => (
          <button
            key={b.language}
            type="button"
            lang={b.language}
            aria-label={`${b.label} (${question})`}
            className="min-h-9 text-sm font-bold text-accent disabled:opacity-50"
            disabled={pending}
            onClick={() => ask(b.language)}
          >
            {pending && asked === b.language ? b.pending : b.label}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {explanation && (
          <div className="grid gap-2 rounded-lg bg-accent-soft px-3 py-2">
            {explanation.also_right && (
              <p className="font-bold">
                {language === "id"
                  ? "Menurut AI, jawabanmu juga bisa diterima. Nilaimu tidak berubah."
                  : "The AI thinks your answer is also acceptable. Your score stays the same."}
              </p>
            )}
            <p lang={language}>{explanation.explanation}</p>
            <p lang={language} className="font-bold">
              {explanation.tip}
            </p>
            <ul className="grid list-inside list-disc gap-1">
              {explanation.examples.map((example) => (
                <li key={example}>{example}</li>
              ))}
            </ul>
          </div>
        )}
        {shown.error && <p className="error">{shown.error}</p>}
      </div>
    </div>
  );
}
