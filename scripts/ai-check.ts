import { readFile } from "node:fs/promises";
import { requestAssessment } from "../src/lib/ai/assess";
import { CEFR, bandToStep, stepLabel } from "../src/lib/ai/bands";
import { locateMistakes } from "../src/lib/ai/mistakes";
import { run } from "./prompt";

type Sample = { level: (typeof CEFR)[number] | "clean"; text: string };
const RUNS = 3;

/** Checks how accurate and how steady the AI judge is. Costs real money (roughly $2). */
run(async () => {
  const samples = JSON.parse(await readFile("scripts/ai-samples.json", "utf8")) as Sample[];
  let problems = 0;
  let tokens = { input: 0, output: 0 };

  const check = async (sample: Sample, index: number) => {
    const results = await Promise.all(
      Array.from({ length: RUNS }, () =>
        requestAssessment({
          level: "intermediate",
          task: "Write about a topic of your choice.",
          minWords: 20,
          maxWords: 200,
          text: sample.text,
        }),
      ),
    );
    for (const { usage } of results) {
      tokens = { input: tokens.input + usage.inputTokens, output: tokens.output + usage.outputTokens };
    }
    if (sample.level === "clean") {
      const counts = results.map((r) => locateMistakes(sample.text, r.data.mistakes).length);
      const ok = counts.every((n) => n === 0);
      if (!ok) problems++;
      return `${ok ? "ok  " : "FAIL"} #${index + 1} clean text, mistakes reported: ${counts.join(", ")}`;
    }
    // Grammar and vocabulary only: the samples were not written for one task.
    const steps = results.map((r) =>
      Math.round((bandToStep(r.data.grammar) + bandToStep(r.data.vocabulary)) / 2),
    );
    const target = CEFR.indexOf(sample.level);
    const near = steps.every((s) => Math.abs(Math.floor((s - 1) / 3) - target) <= 1);
    const steady = Math.max(...steps) - Math.min(...steps) <= 2;
    if (!near || !steady) problems++;
    return `${near && steady ? "ok  " : "FAIL"} #${index + 1} expected ${sample.level}, got ${steps.map(stepLabel).join(", ")}`;
  };

  // Four samples at a time keeps it fast without hitting rate limits.
  for (let i = 0; i < samples.length; i += 4) {
    const lines = await Promise.all(samples.slice(i, i + 4).map((s, j) => check(s, i + j)));
    console.log(lines.join("\n"));
  }
  console.log(`\nTokens: ${tokens.input} in, ${tokens.output} out`);
  if (problems) throw new Error(`${problems} of ${samples.length} samples missed the target`);
  console.log("The judge meets the target");
});
