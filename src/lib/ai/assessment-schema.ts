import { z } from "zod";
import { CEFR, POSITIONS } from "./bands";

export const MISTAKE_CATEGORIES = [
  "tense",
  "article",
  "preposition",
  "agreement",
  "plural",
  "word_choice",
  "word_order",
  "spelling",
  "punctuation",
  "other",
] as const;
export type MistakeCategory = (typeof MISTAKE_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<MistakeCategory, string> = {
  tense: "Verb tense",
  article: "Articles (a, an, the)",
  preposition: "Prepositions",
  agreement: "Subject and verb",
  plural: "Singular and plural",
  word_choice: "Word choice",
  word_order: "Word order",
  spelling: "Spelling",
  punctuation: "Punctuation",
  other: "Other",
};

const band = (what: string) =>
  z
    .object({
      cefr: z.enum(CEFR),
      position: z.enum(POSITIONS),
      reason: z.string().describe("One or two sentences that point to evidence in the text"),
    })
    .describe(what);

export const mistakeSchema = z.object({
  original: z.string().describe("The wrong words, copied exactly from the text. Keep it short: 1 to 8 words"),
  correction: z.string().describe("The same words, corrected"),
  category: z.enum(MISTAKE_CATEGORIES),
  explanation: z.string().describe("Why it is wrong. For spelling: the rule or a memory tip"),
});

export const assessmentSchema = z.object({
  grammar: band("Range and accuracy of grammar"),
  vocabulary: band("Range and accuracy of words, including spelling"),
  clarity: band("Organisation, linking and how easy it is to follow"),
  task: band("How completely and appropriately the text answers the task"),
  summary: z.string().describe("Two or three honest sentences for the writer about the overall quality"),
  mistakes: z.array(mistakeSchema).describe("Every real mistake, in the order of the text"),
  more_natural: z
    .array(z.object({ original: z.string(), suggestion: z.string() }))
    .describe("Correct phrases that a fluent speaker would say differently. At most 5"),
  strengths: z.array(z.string()).describe("0 to 2 specific things done well"),
  next_focus: z.string().describe("The one thing to practise next, with a concrete way to do it"),
  corrected_text: z.string().describe("The full text with mistakes corrected, in the writer's own style"),
});
export type Assessment = z.infer<typeof assessmentSchema>;
/** A conversation has no single text to correct. */
export const conversationSchema = assessmentSchema.omit({ corrected_text: true });

export const SKILL_BANDS = ["grammar", "vocabulary", "clarity", "task"] as const;
export type SkillBand = (typeof SKILL_BANDS)[number];

export const SKILL_BAND_LABELS: Record<SkillBand, string> = {
  grammar: "Grammar",
  vocabulary: "Vocabulary",
  clarity: "Clarity",
  task: "Task",
};
