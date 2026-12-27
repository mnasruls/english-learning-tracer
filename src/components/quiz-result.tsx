import type { QuizResultItem } from "@/lib/exercises/quiz";
import { SubmitButton } from "./submit-button";

export function QuizResult({
  items,
  reported = [],
  onReport,
}: {
  items: QuizResultItem[];
  reported?: number[];
  onReport?: (question: number) => Promise<void>;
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
