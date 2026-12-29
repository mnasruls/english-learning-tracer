import { z } from "zod";

export const SKILLS = ["grammar", "vocabulary", "reading", "writing", "speaking", "listening"] as const;
export type Skill = (typeof SKILLS)[number];

export const SKILL_LABELS: Record<Skill, string> = {
  grammar: "Grammar",
  vocabulary: "Vocabulary",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
  listening: "Listening",
};

export const questionSchema = z
  .strictObject({
    q: z.string().min(1),
    answer: z.string().min(1),
    wrong: z.array(z.string().min(1)).min(1).max(3),
    why: z.string().min(1),
  })
  .refine((v) => new Set([v.answer, ...v.wrong]).size === v.wrong.length + 1, "Options must differ");
export type Question = z.infer<typeof questionSchema>;

const base = {
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  isCheckpoint: z.boolean().default(false),
};

/** Each item is one recording, which must stay well under 30 seconds. */
const spokenItems = z.array(z.string().min(1).max(160)).min(3).max(8);

/** One schema per exercise type. `content/` files are checked against these. */
export const exerciseFileSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...base,
    type: z.literal("grammar_quiz"),
    content: z.strictObject({ questions: z.array(questionSchema).min(3) }),
  }),
  z.strictObject({
    ...base,
    type: z.literal("vocabulary_quiz"),
    content: z.strictObject({ questions: z.array(questionSchema).min(3) }),
  }),
  z.strictObject({
    ...base,
    type: z.literal("reading"),
    content: z.strictObject({ text: z.string().min(1), questions: z.array(questionSchema).min(3) }),
  }),
  z.strictObject({
    ...base,
    type: z.literal("writing"),
    content: z.strictObject({
      prompt: z.string().min(1),
      minWords: z.int().positive(),
      maxWords: z.int().positive(),
    }),
  }),
  z.strictObject({
    ...base,
    type: z.literal("read_aloud"),
    content: z.strictObject({ items: spokenItems }),
  }),
  z.strictObject({
    ...base,
    type: z.literal("similar_sounds"),
    content: z.strictObject({
      /** IPA symbols as Azure Speech writes them for US English. */
      sounds: z.array(z.string().min(1)).length(2),
      tip: z.string().min(1),
      items: spokenItems,
    }),
  }),
  z.strictObject({
    ...base,
    type: z.literal("dictation"),
    content: z.strictObject({ items: spokenItems }),
  }),
]);
export type ExerciseFile = z.infer<typeof exerciseFileSchema>;
export type ExerciseType = ExerciseFile["type"];
export type ExerciseContent = ExerciseFile["content"];
export type ContentOf<T extends ExerciseType> = Extract<ExerciseFile, { type: T }>["content"];

export const EXERCISE_TYPES = [
  "grammar_quiz",
  "vocabulary_quiz",
  "reading",
  "writing",
  "read_aloud",
  "similar_sounds",
  "dictation",
] as const satisfies ExerciseType[];

export const SKILL_OF: Record<ExerciseType, Skill> = {
  grammar_quiz: "grammar",
  vocabulary_quiz: "vocabulary",
  reading: "reading",
  writing: "writing",
  read_aloud: "speaking",
  similar_sounds: "speaking",
  dictation: "listening",
};

export const placementSchema = z.array(
  z.strictObject({ band: z.enum(["A", "B1", "B2", "C1"]), questions: z.array(questionSchema) }),
);

