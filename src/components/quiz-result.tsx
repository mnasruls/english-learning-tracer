import type { QuizResultItem } from "@/lib/exercises/quiz";
import type { ExplainLanguage } from "@/lib/explain/explain-schema";
import { ExplainButton, type ExplainState } from "./explain-button";
import { SubmitButton } from "./submit-button";

export function QuizResult({
  items,
  reported = [],
  onReport,
  onExplain,
}: {
  items: QuizResultItem[];
  reported?: number[];
  onReport?: (question: number) => Promise<void>;
  onExplain: (question: number, language: ExplainLanguage) => Promise<ExplainState>;
}) {
  return (
    <ol className="grid gap-3">
      {items.map((item, i) => {
        const right = item.chosen === item.answer;
        return (
          <li key={i} className="card grid gap-1">
            <p className="font-bold">
              {i + 1}. {item.q}
            </p>
            {right ? (
              <p className="text-good">✓ Correct: {item.answer}</p>
            ) : (
              <>
                <p className="text-bad">✗ Your answer: {item.chosen ?? "not answered"}</p>
                <p className="text-good">Correct answer: {item.answer}</p>
              </>
            )}
            <p className="text-muted">{item.why}</p>
            {!right && <ExplainButton action={onExplain.bind(null, i)} question={i + 1} />}
            {onReport &&
              (reported.includes(i) ? (
                <p className="text-sm text-muted">Reported. This question does not count.</p>
              ) : (
                <form action={onReport.bind(null, i)}>
                  <SubmitButton pendingText="Reporting…" className="min-h-9 text-sm font-bold text-accent">
                    This question is wrong
                  </SubmitButton>
                </form>
              ))}
          </li>
        );
      })}
    </ol>
  );
}
