export const AI_ERRORS = ["not_configured", "limit", "refused", "invalid", "unavailable"] as const;
export type AiErrorCode = (typeof AI_ERRORS)[number];

export const AI_ERROR_TEXT: Record<AiErrorCode, string> = {
  not_configured: "The AI is not set up yet. Check the ANTHROPIC_API_KEY setting.",
  limit: "You have reached the limit for the last 24 hours. Your work is saved, so you can try again later.",
  refused: "The AI declined to check this text. Change the topic or wording and try again.",
  invalid: "The AI gave an incomplete answer. Try again.",
  unavailable: "The AI is not available right now. Try again in a few minutes.",
};

export class AiError extends Error {
  constructor(
    readonly code: AiErrorCode,
    /** False when the request surely cost nothing, so it should not use up the daily limit. */
    readonly billed: boolean,
    cause?: unknown,
  ) {
    super(AI_ERROR_TEXT[code], { cause });
  }
}
