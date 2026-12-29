export const AI_KINDS = ["assessment", "report", "tips", "recording", "voice", "conversation", "reply", "quiz", "explain"] as const;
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
  conversation: 2,
  /** 2 conversations of 20 messages, plus some retries. */
  reply: 50,
  /** Quizzes made from the user's own mistakes. */
  quiz: 3,
  /** One wrong quiz answer explained. Repeats are free. */
  explain: 20,
};
