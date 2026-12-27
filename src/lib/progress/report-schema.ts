import { z } from "zod";

export const reportSchema = z.object({
  summary: z.string().describe("Two or three honest sentences about the week"),
  improved: z.array(z.string()).describe("What the numbers show got better. Empty if nothing did"),
  not_improved: z.array(z.string()).describe("What stayed the same or got worse"),
  repeated_mistake: z
    .object({
      title: z.string(),
      explanation: z.string().describe("The rule, explained simply"),
      examples: z.array(z.object({ original: z.string(), correction: z.string() })),
    })
    .nullable()
    .describe("The most important repeated mistake, or null if there are no mistakes"),
  exercises: z.array(z.object({ slug: z.string(), reason: z.string() })).describe("Up to 3, only from the list"),
});
export type Report = z.infer<typeof reportSchema>;
