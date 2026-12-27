import { CATEGORY_LABELS, type MistakeCategory } from "@/lib/ai/assessment-schema";

type Mistake = { id: number; original: string; correction: string; category: MistakeCategory; explanation: string };

export function MistakeList({ mistakes }: { mistakes: Mistake[] }) {
  if (!mistakes.length) return <p className="card">No mistakes found.</p>;
  return (
    <ol className="grid gap-3">
      {mistakes.map((m, i) => (
        <li key={m.id} className="card grid gap-1">
          <p className="text-lg">
            <span className="mr-2 text-muted">{i + 1}.</span>
            <del className="text-bad decoration-2">{m.original}</del>{" "}
            <ins className="font-bold text-good no-underline">{m.correction || "(remove)"}</ins>
          </p>
          <p>{m.explanation}</p>
          <p className="text-sm text-muted">{CATEGORY_LABELS[m.category]}</p>
        </li>
      ))}
    </ol>
  );
}
