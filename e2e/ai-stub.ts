import type { Report } from "../src/lib/progress/report-schema";
import { sampleAssessment, startAiStub } from "../tests/support/ai-stub";

const report: Report = {
  summary: "You wrote regularly this week. Grammar is moving up slowly.",
  improved: ["Fewer spelling mistakes than before."],
  not_improved: ["Articles are still a problem in most texts."],
  repeated_mistake: {
    title: "Verb tense",
    explanation: "Use have with I, you, we and they.",
    examples: [{ original: "I has", correction: "I have" }],
  },
  exercises: [{ slug: "beginner-a-an-and-the", reason: "Articles are your most common mistake." }],
};

await startAiStub(async (body) => {
  await new Promise((done) => setTimeout(done, 500));
  if (body.stream) {
    const last = JSON.stringify(body.messages.at(-1));
    if (last.includes("make it fail")) return { stop_reason: "refusal", text: "" };
    return { text: 'Fix: "I want eat" → "I want to eat"\n\nGood choice! Would you like rice with that?' };
  }
  const properties = body.output_config?.format?.schema.properties ?? {};
  if ("not_improved" in properties) return { json: report };
  if ("rule" in properties) {
    const questions = ["I ___ a cat.", "We ___ time.", "They ___ a car."].map((q) => ({
      q,
      answer: "have",
      wrong: ["has", "having"],
      why: "Use have here.",
    }));
    return { json: { rule: "Use have with I, you, we and they.", questions } };
  }
  if ("tips" in properties) return { json: { tips: [{ sound: "/θ/ in think", advice: "Tongue between your teeth." }] } };
  return { json: sampleAssessment };
}, 3198);
console.log("AI stub is ready");
