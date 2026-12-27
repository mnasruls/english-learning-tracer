import type { QuizResultItem } from "@/lib/exercises/quiz";

export function QuizResult({ items }: { items: QuizResultItem[] }) {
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
          </li>
        );
      })}
    </ol>
  );
}
