export const LEVELS = ["beginner", "intermediate", "advanced", "professional"] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_INFO: Record<Level, { label: string; cefr: string; focus: string }> = {
  beginner: {
    label: "Beginner",
    cefr: "A1–A2",
    focus: "Basic grammar, daily words and short sentences",
  },
  intermediate: {
    label: "Intermediate",
    cefr: "B1–B2",
    focus: "Tenses, opinions, emails and longer texts",
  },
  advanced: {
    label: "Advanced",
    cefr: "C1",
    focus: "Complex grammar, essays, idioms and tone",
  },
  professional: {
    label: "Professional",
    cefr: "B2 and above",
    focus: "English for work: meetings, reports and interviews",
  },
};

export function isLevel(value: unknown): value is Level {
  return typeof value === "string" && (LEVELS as readonly string[]).includes(value);
}
