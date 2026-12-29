import { z } from "zod";

export const LESSON_KIND_LABELS = { grammar: "Grammar", vocabulary: "Vocabulary", writing: "Writing" } as const;

const text = z.string().min(1);

/** `content/lessons/<level>.json` is checked against this. */
export const lessonFileSchema = z.array(
  z.strictObject({
    slug: z.string().regex(/^[a-z0-9-]+$/),
    title: text,
    kind: z.enum(["grammar", "vocabulary", "writing"]),
    intro: text,
    sections: z
      .array(
        z.strictObject({
          title: text,
          text,
          examples: z.array(z.strictObject({ text, note: text.optional() })),
        }),
      )
      .default([]),
    words: z.array(z.strictObject({ word: text.max(80), meaning: text.max(300), example: text.max(500) })).default([]),
    mistakes: z.array(z.strictObject({ wrong: text, right: text, why: text })).default([]),
    /** Slugs of exercises at the same level. */
    practice: z.array(text).min(1),
  }),
);
