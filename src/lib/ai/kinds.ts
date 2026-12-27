export const AI_KINDS = ["assessment", "report", "tips", "recording", "voice"] as const;
export type AiKind = (typeof AI_KINDS)[number];

/** Requests per user in 24 hours. This is what protects the budget. */
export const DAILY_LIMITS: Record<AiKind, number> = {
  assessment: 10,
  report: 3,
  tips: 15,
  /** Azure Speech: one per recording. */
  recording: 80,
  /** Azure Speech: one per sentence read aloud by the computer. */
  voice: 200,
};
