import { sampleAssessment, startAiStub } from "../tests/support/ai-stub";

await startAiStub(async () => {
  await new Promise((done) => setTimeout(done, 500));
  return { json: sampleAssessment };
}, 3198);
console.log("AI stub is ready");
