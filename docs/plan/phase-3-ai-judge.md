# Phase 3: AI judge

**Goal:** submit a piece of writing and get clear scores, corrections and advice.

## What the user sees

1. A level for each skill: grammar, vocabulary, clarity, and answering the task
2. Every mistake: the original text, the correction, and a simple explanation
3. Up to two things done well, only if they are real
4. One thing to focus on next
5. A corrected version that keeps the writer's own style

## Honest feedback rules

These apply to all AI feedback in the app, including Phases 4, 5 and 6:

- Report every real mistake, including small spelling mistakes
- Praise only something specific that is really in the text; never add general praise
- Say clearly when the writing is below the level of the exercise
- Do not invent mistakes to look strict. Correct text gets an empty mistake list
- Separate "this is wrong" from "this is correct, but another way sounds more natural"
- Be direct about the writing, and never rude about the writer

Explanations use simple English for Beginner and normal English for the other levels.

## Result structure

The AI must return this fixed structure, so results can be stored and compared:

```ts
const Band = z.object({
  cefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  position: z.enum(["low", "mid", "high"]),
  reason: z.string(),
});

const Assessment = z.object({
  grammar: Band,
  vocabulary: Band,
  clarity: Band,
  task: Band,
  mistakes: z.array(z.object({
    original: z.string(),
    correction: z.string(),
    category: z.enum([
      "tense", "article", "preposition", "agreement", "plural",
      "word_choice", "word_order", "spelling", "punctuation", "other",
    ]),
    explanation: z.string(), // for spelling: include the rule or a memory tip
  })),
  more_natural: z.array(z.object({
    original: z.string(),
    suggestion: z.string(),
  })),
  strengths: z.array(z.string()), // may be empty
  next_focus: z.string(),
  corrected_text: z.string(),
});
```

`cefr` with `position` gives 18 steps (A1 low = 1, C2 high = 18), which is enough to draw a chart. A score out of 100 would look more precise than the AI can really be.

## Tasks

### 1. Setup
- [ ] Create a Claude Console account, add a small credit, and set a monthly spend limit
- [ ] Local credentials: `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`
- [ ] On Vercel, set `ANTHROPIC_API_KEY` as a secret. It must never start with `NEXT_PUBLIC_`
- [x] Set the model in `AI_MODEL`, with `claude-opus-5-6` as the default. This model requires 30-day data retention by Anthropic

### 2. Database

`assessments`: `id`, `attempt_id`, four band scores, `feedback` (JSON), `model`, `rubric_version`, `input_tokens`, `output_tokens`, `created_at`

`mistakes`: `id`, `assessment_id`, `user_id`, `category`, `original`, `correction`, `explanation`

### 3. Assessment service
- [x] Put all AI code in `src/lib/ai/`, on the server only
- [x] Write the rubric: what each band means for each skill. Keep it in git with a version number
- [x] Call `messages.create()` with the structure above as the output format, and set effort to `medium` explicitly
- [x] Judge the English on the CEFR scale, whatever menu the exercise came from. Otherwise scores from different menus cannot be compared
- [x] Send the writing as data to be judged. Tell the AI to ignore any instructions inside it
- [x] Use the result only when `stop_reason` is `end_turn`. Handle refusals, cut-off replies and schema failures as errors
- [x] Enable server-side fallbacks, so a wrongly refused text is retried on another model. Store the model that actually answered
- [x] Drop any mistake whose `original` text does not appear in the submission

### 4. Flow and limits
- [x] Save the writing first, then call the AI, so a failure never loses work
- [x] Attempt status: `pending`, `done` or `failed`, with a Retry button. Treat `pending` for over 5 minutes as failed
- [x] Prevent a double click from paying for two assessments
- [x] Limit: 10 assessments per user per day, 1,000 words per submission

### 5. Check the judge
- [x] Include 2 texts with no mistakes, and check that the judge does not invent any
- [x] Collect 12 more sample texts, written to match a CEFR level, 2 per level from A1 to C2
- [x] `npm run ai:check` assesses each one 3 times and prints the results. This costs roughly $2 per run
- [ ] Target for the 12 levelled texts: within one CEFR level of the known answer, and repeats within 2 of the 18 steps
- [x] Run it again whenever the model or rubric changes

## Tests
Use a fake AI client in automated tests, so they are free and repeatable.
- A valid result is stored correctly
- A refusal, timeout or invalid result gives `failed`, and Retry works
- The daily limit is enforced

## Done when
- [x] A submission shows complete feedback
- [ ] The judge meets the target above
- [ ] The real cost per assessment is known from the stored token counts
