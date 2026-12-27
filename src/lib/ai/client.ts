import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { AiError } from "./errors";

export const aiModel = () => process.env.AI_MODEL || "claude-opus-5-6";

let client: Anthropic | undefined;
export function getClient() {
  client ??= new Anthropic({ timeout: 270_000, maxRetries: 2 });
  return client;
}

export function toAiError(error: unknown): AiError {
  if (error instanceof AiError) return error;
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return new AiError("not_configured", false, error);
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError) return new AiError("unavailable", true, error);
  if (error instanceof Anthropic.APIError) return new AiError("unavailable", false, error);
  // The SDK throws a plain error when no credentials are found.
  if (error instanceof Error && /authentication|api ?key|credential/i.test(error.message)) {
    return new AiError("not_configured", false, error);
  }
  return new AiError("invalid", true, error);
}

/** Retries a wrongly refused request on another model. Models without this feature ignore it. */
export const REFUSAL_FALLBACK = {
  betas: ["server-side-fallback-2026-07-01" as const],
  fallbacks: "default" as const,
};

export type Usage = { model: string; inputTokens: number; outputTokens: number };

export function readUsage(message: { model: string; usage: Anthropic.Beta.BetaUsage }): Usage {
  const { usage } = message;
  return {
    model: message.model,
    inputTokens:
      usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0),
    outputTokens: usage.output_tokens,
  };
}

/** One question to the AI, with an answer in a fixed structure. */
export async function askStructured<S extends z.ZodType>(options: {
  system: string;
  user: string;
  schema: S;
  effort?: "low" | "medium" | "high";
}): Promise<{ data: z.infer<S>; usage: Usage }> {
  const model = aiModel();
  try {
    // create(), not parse(): parse() throws on half-finished JSON before the stop reason can be read.
    const response = await getClient().beta.messages.create({
      model,
      max_tokens: 20_000,
      system: options.system,
      messages: [{ role: "user", content: options.user }],
      output_config: { effort: options.effort ?? "medium", format: betaZodOutputFormat(options.schema) },
      ...REFUSAL_FALLBACK,
    });
    if (response.stop_reason === "refusal") throw new AiError("refused", true);
    const text = response.content.findLast((block) => block.type === "text")?.text;
    if (response.stop_reason !== "end_turn" || !text) throw new AiError("invalid", true);
    return { data: options.schema.parse(JSON.parse(text)), usage: readUsage(response) };
  } catch (error) {
    throw toAiError(error);
  }
}
