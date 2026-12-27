import type { Level } from "../levels";

export type BandScores = Record<"A" | "B1" | "B2" | "C1", number>;

/** Suggests a level from the number of correct answers (0-5) in each band. */
export function suggestLevel(s: BandScores): Level {
  if (s.A < 4 || s.B1 < 3) return "beginner";
  if (s.B2 < 4 || s.C1 < 3) return "intermediate";
  return "advanced";
}
