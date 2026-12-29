import { z } from "zod";

export const EXPLAIN_LANGUAGES = ["en", "id"] as const;
export type ExplainLanguage = (typeof EXPLAIN_LANGUAGES)[number];

export const explanationSchema = z.object({
  also_right: z
    .boolean()
    .describe("True only if a fluent speaker would also accept the learner's answer in this exact sentence"),
  explanation: z
    .string()
    .describe("Why the learner's answer does not work here and the correct one does. Two to four short sentences"),
  tip: z.string().describe("One sentence that helps to remember the rule"),
  examples: z.array(z.string()).describe("Exactly 2 new, correct English sentences that show the rule"),
});
export type Explanation = z.infer<typeof explanationSchema>;
