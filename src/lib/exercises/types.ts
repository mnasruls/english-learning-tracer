import { z } from "zod";

export const SKILLS = ["grammar", "reading", "writing"] as const;
export type Skill = (typeof SKILLS)[number];

export const SKILL_LABELS: Record<Skill, string> = {
  grammar: "Grammar",
  reading: "Reading",
  writing: "Writing",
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

/** One schema per exercise type. `content/` files are checked against these. */
export const exerciseFileSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...base,
    type: z.literal("grammar_quiz"),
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
]);
export type ExerciseFile = z.infer<typeof exerciseFileSchema>;
export type ExerciseType = ExerciseFile["type"];
export type ExerciseContent = ExerciseFile["content"];
export type ContentOf<T extends ExerciseType> = Extract<ExerciseFile, { type: T }>["content"];

export const EXERCISE_TYPES = ["grammar_quiz", "reading", "writing"] as const satisfies ExerciseType[];

export const SKILL_OF: Record<ExerciseType, Skill> = {
  grammar_quiz: "grammar",
  reading: "reading",
  writing: "writing",
};

export const placementSchema = z.array(
  z.strictObject({ band: z.enum(["A", "B1", "B2", "C1"]), questions: z.array(questionSchema) }),
);

