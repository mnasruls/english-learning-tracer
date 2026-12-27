export const CEFR = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const POSITIONS = ["low", "mid", "high"] as const;
export type BandValue = { cefr: (typeof CEFR)[number]; position: (typeof POSITIONS)[number] };

/** 18 steps: A1 low = 1, C2 high = 18. */
export const bandToStep = ({ cefr, position }: BandValue) =>
  CEFR.indexOf(cefr) * 3 + POSITIONS.indexOf(position) + 1;

export function stepToBand(step: number): BandValue {
  const i = Math.min(17, Math.max(0, Math.round(step) - 1));
  return { cefr: CEFR[Math.floor(i / 3)]!, position: POSITIONS[i % 3]! };
}

export function stepLabel(step: number) {
  const { cefr, position } = stepToBand(step);
  return `${cefr} ${position}`;
}
