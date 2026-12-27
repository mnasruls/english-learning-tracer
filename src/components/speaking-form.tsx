"use client";

import { useRef, useState, useTransition } from "react";
import { overallScore, type SpokenItem } from "@/lib/speech/pronunciation";
import { recordPronunciation, RecordingError } from "@/lib/speech/recorder";
import { ListenButton } from "./listen-button";
import { SpokenWords, wordLegend } from "./spoken-words";

type Result = { item: SpokenItem; before?: number };

export function SpeakingForm({
  slug,
  items,
  save,
}: {
  slug: string;
  items: string[];
  save: (submissionId: string, results: (SpokenItem | null)[]) => Promise<{ error?: string }>;
}) {
  const submissionId = useRef<string>(undefined);
  const [results, setResults] = useState<Record<number, Result>>({});
  const [active, setActive] = useState<{ index: number; listening: boolean }>();
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [saveError, setSaveError] = useState<string>();
  const [saving, startSaving] = useTransition();
  const done = Object.keys(results).length;

  async function record(index: number) {
    setErrors((e) => ({ ...e, [index]: "" }));
    setActive({ index, listening: false });
    try {
      const item = await recordPronunciation(items[index]!, () => setActive({ index, listening: true }));
      setResults((r) => ({ ...r, [index]: { item, before: r[index] && overallScore(r[index].item) } }));
    } catch (error) {
      const message = error instanceof RecordingError ? error.message : "The recording failed. Try again.";
      setErrors((e) => ({ ...e, [index]: message }));
    }
    setActive(undefined);
  }

  function finish() {
    submissionId.current ??= crypto.randomUUID();
    startSaving(async () => {
      const response = await save(submissionId.current!, items.map((_, i) => results[i]?.item ?? null));
      setSaveError(response?.error);
    });
  }

  return (
    <div className="grid gap-4">
      <p className="text-muted">
        Press Record, read the text aloud, then pause. Recording stops by itself. Your voice is sent to Microsoft Azure to
        be scored, and this app does not keep the recording.
      </p>
      {items.map((text, i) => {
        const result = results[i];
        const mine = active?.index === i;
        return (
          <section key={i} className="card grid gap-3" aria-label={`Sentence ${i + 1}`}>
            <p className="text-xl font-bold">{text}</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn" onClick={() => record(i)} disabled={active !== undefined || saving}>
                {mine ? (active.listening ? "Listening… speak now" : "Starting…") : result ? "Try again" : "Record"}
              </button>
              <ListenButton source={{ slug, item: i }} />
              <ListenButton source={{ slug, item: i }} slow />
            </div>
            {errors[i] && (
              <p className="error" role="alert">
                {errors[i]}
              </p>
            )}
            {result && (
              <div className="grid gap-3 border-t border-line pt-3" aria-live="polite">
                <p>
                  <strong className="text-2xl">{overallScore(result.item)}%</strong>
                  {result.before !== undefined && <span className="text-muted"> (before: {result.before}%)</span>}
                </p>
                <SpokenWords item={result.item} />
              </div>
            )}
          </section>
        );
      })}
      {done > 0 && wordLegend}
      {saveError && (
        <p className="error" role="alert">
          {saveError}
        </p>
      )}
      <button className="btn justify-self-start" onClick={finish} disabled={!done || active !== undefined || saving}>
        {saving ? "Saving…" : `Finish and save (${done} of ${items.length})`}
      </button>
    </div>
  );
}
