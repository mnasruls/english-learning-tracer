import { CATEGORY_LABELS } from "@/lib/ai/assessment-schema";
import type { Stats } from "@/lib/progress/stats";

/** Mistakes per 100 words: the last 4 weeks above the 4 weeks before. */
export function MistakeBars({ items }: { items: Stats["topMistakes"] }) {
  const longest = Math.max(...items.flatMap((i) => [i.recent ?? 0, i.previous ?? 0]), 0.1);
  const bar = (value: number, color: string) => (
    <span className="flex items-center gap-2">
      <span className="h-3 rounded-r" style={{ width: `${(value / longest) * 80}%`, minWidth: 2, background: color }} />
      <span className="text-sm tabular-nums">{value}</span>
    </span>
  );
  return (
    <div className="card grid gap-4">
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-hidden>
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-sm" style={{ background: "var(--accent)" }} /> Last 4 weeks
        </span>
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-sm" style={{ background: "var(--chart-before)" }} /> 4 weeks before
        </span>
      </p>
      <ul className="grid gap-4">
        {items.map((item) => (
          <li key={item.category} className="grid gap-1">
            <span className="font-bold">{CATEGORY_LABELS[item.category]}</span>
            <span className="sr-only">
              Last 4 weeks {item.recent ?? "no data"}, 4 weeks before {item.previous ?? "no data"}
            </span>
            <span aria-hidden className="grid gap-0.5">
              {bar(item.recent ?? 0, "var(--accent)")}
              {item.previous === null ? (
                <span className="text-sm text-muted">No writing in the 4 weeks before</span>
              ) : (
                bar(item.previous, "var(--chart-before)")
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
