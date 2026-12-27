import { CEFR, stepLabel, stepToBand } from "@/lib/ai/bands";

/** Shows where a score sits on the A1-C2 scale. */
export function BandMeter({ label, step, reason }: { label: string; step: number; reason?: string }) {
  const { cefr } = stepToBand(step);
  return (
    <div className="grid gap-1">
      <p className="flex justify-between gap-2">
        <span className="font-bold">{label}</span>
        <span className="font-bold text-accent">{stepLabel(step)}</span>
      </p>
      <div className="h-2 overflow-hidden rounded-full bg-accent-soft" aria-hidden>
        <div className="h-full rounded-full bg-accent" style={{ width: `${(step / 18) * 100}%` }} />
      </div>
      <p className="flex justify-between text-xs text-muted" aria-hidden>
        {CEFR.map((c) => (
          <span key={c} className={`flex-1 text-center ${c === cefr ? "font-bold text-ink" : ""}`}>
            {c}
          </span>
        ))}
      </p>
      {reason && <p className="text-muted">{reason}</p>}
    </div>
  );
}
