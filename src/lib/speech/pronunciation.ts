import { z } from "zod";

const score = z.number().min(0).max(100);
export const WORD_ERRORS = ["none", "mispronounced", "skipped", "extra"] as const;

export const spokenWordSchema = z.object({
  word: z.string().max(60),
  accuracy: score,
  error: z.enum(WORD_ERRORS),
  sounds: z.array(z.object({ ipa: z.string().max(8), accuracy: score })).max(40),
});
export type SpokenWord = z.infer<typeof spokenWordSchema>;

/** One recorded sentence. */
export const spokenItemSchema = z.object({
  text: z.string().max(1000),
  accuracy: score,
  fluency: score,
  completeness: score,
  words: z.array(spokenWordSchema).max(200),
});
export type SpokenItem = z.infer<typeof spokenItemSchema>;

export type WordStatus = "good" | "unclear" | "wrong" | "skipped" | "extra";

export function wordStatus({ error, accuracy }: SpokenWord): WordStatus {
  if (error === "skipped") return "skipped";
  if (error === "extra") return "extra";
  if (accuracy < 60) return "wrong";
  return accuracy < 80 ? "unclear" : "good";
}

const azureScores = z.object({
  AccuracyScore: z.number().default(0),
  FluencyScore: z.number().default(0),
  CompletenessScore: z.number().default(0),
});
const azureResult = z.object({
  NBest: z
    .array(
      z.object({
        PronunciationAssessment: azureScores,
        Words: z
          .array(
            z.object({
              Word: z.string(),
              PronunciationAssessment: z
                .object({ AccuracyScore: z.number().default(0), ErrorType: z.string().default("None") })
                .optional(),
              Phonemes: z
                .array(
                  z.object({
                    Phoneme: z.string().default(""),
                    PronunciationAssessment: z.object({ AccuracyScore: z.number().default(0) }).optional(),
                  }),
                )
                .default([]),
            }),
          )
          .default([]),
      }),
    )
    .min(1),
});

const ERRORS: Record<string, SpokenWord["error"]> = {
  Omission: "skipped",
  Insertion: "extra",
  Mispronunciation: "mispronounced",
};

/** The same sound can be written in two ways; the exercises use these forms. */
const normalizeIpa = (ipa: string) => ipa.replace("ʧ", "tʃ").replace("ʤ", "dʒ").replace("ː", "");

/** Turns the JSON from Azure Speech into the small structure that the app stores. */
export function parseAzureResult(json: string, text: string): SpokenItem {
  const best = azureResult.parse(JSON.parse(json)).NBest[0]!;
  const overall = best.PronunciationAssessment;
  return {
    text,
    accuracy: overall.AccuracyScore,
    fluency: overall.FluencyScore,
    completeness: overall.CompletenessScore,
    words: best.Words.map((w) => ({
      word: w.Word,
      accuracy: w.PronunciationAssessment?.AccuracyScore ?? 0,
      error: ERRORS[w.PronunciationAssessment?.ErrorType ?? ""] ?? "none",
      sounds: w.Phonemes.filter((p) => p.Phoneme && p.PronunciationAssessment).map((p) => ({
        ipa: normalizeIpa(p.Phoneme),
        accuracy: p.PronunciationAssessment!.AccuracyScore,
      })),
    })),
  };
}

const mean = (values: number[]) => Math.round(values.reduce((a, b) => a + b, 0) / values.length);

export const averageScores = (items: SpokenItem[]) => ({
  accuracy: mean(items.map((i) => i.accuracy)),
  fluency: mean(items.map((i) => i.fluency)),
  completeness: mean(items.map((i) => i.completeness)),
});

/** One number for lists and charts. Same weights as Azure's own overall score without prosody. */
export const overallScore = (s: { accuracy: number; fluency: number; completeness: number }) =>
  Math.round(s.accuracy * 0.6 + s.fluency * 0.2 + s.completeness * 0.2);

/** The sounds with the lowest average, if they were heard often enough to be sure. */
export function weakestSounds(items: SpokenItem[], limit = 5, minimum = 3) {
  const sounds = new Map<string, { total: number; count: number; words: Map<string, number> }>();
  for (const word of items.flatMap((i) => i.words)) {
    if (word.error === "skipped" || word.error === "extra") continue;
    for (const { ipa, accuracy } of word.sounds) {
      const entry = sounds.get(ipa) ?? { total: 0, count: 0, words: new Map<string, number>() };
      entry.total += accuracy;
      entry.count += 1;
      if (accuracy < 80) entry.words.set(word.word, accuracy);
      sounds.set(ipa, entry);
    }
  }
  return [...sounds]
    .map(([ipa, e]) => ({
      ipa,
      accuracy: Math.round(e.total / e.count),
      count: e.count,
      words: [...e.words].sort((a, b) => a[1] - b[1]).slice(0, 3).map(([w]) => w),
    }))
    .filter((s) => s.count >= minimum && s.accuracy < 80)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, limit);
}
