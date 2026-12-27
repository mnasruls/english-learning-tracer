export const AI_KINDS = ["assessment", "report"] as const;
export type AiKind = (typeof AI_KINDS)[number];

/** Requests per user in 24 hours. This is what protects the budget. */
export const DAILY_LIMITS: Record<AiKind, number> = { assessment: 10, report: 3 };
