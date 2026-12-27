import type { Trend } from "@/lib/progress/stats";

const TRENDS: Record<Trend, { text: string; style: string }> = {
  improving: { text: "▲ Improving", style: "text-good" },
  steady: { text: "= Steady", style: "text-muted" },
  declining: { text: "▼ Declining", style: "text-bad" },
  not_enough_data: { text: "Not enough data yet", style: "text-muted font-normal" },
};

export function TrendLabel({ trend }: { trend: Trend }) {
  return <span className={`font-bold ${TRENDS[trend].style}`}>{TRENDS[trend].text}</span>;
}
