# Phase 2: Levels and practice

**Goal:** choose a level, complete an exercise, and find it later in the history. No AI yet.

## Exercise types

| Type | How it is checked |
|---|---|
| Grammar quiz | By code, from an answer key |
| Reading: a text with questions | By code, from an answer key |
| Writing: a prompt with a word range | Saved only; AI checks it from Phase 3 |

Quizzes have one correct answer, so code checks them instantly and for free. AI is kept for writing.

## Tasks

### 1. Database

`exercises`: `id`, `slug` (unique), `level`, `skill`, `type`, `title`, `content` (JSON), `is_checkpoint`, `is_active`

`attempts`: `id`, `user_id`, `exercise_id`, `answer` (JSON), `score` (empty for writing), `word_count`, `status`, `submitted_at`

- [ ] Define a Zod schema for each exercise type's `content` and `answer`

### 2. Content
- [ ] Store exercises as JSON files in `content/<level>/`, so changes are visible in git
- [ ] `npm run content:sync` validates the files, then inserts or updates by `slug`
- [ ] Write a starter set per level: 5 grammar quizzes, 3 readings, 5 writing prompts (52 in total)
- [ ] Mark 2 writing prompts per level as checkpoints. Phase 4 uses them to measure progress fairly
- [ ] AI may draft exercises, but a person checks every answer key before it is added

### 3. Pages
- [ ] `/levels/[level]`: exercises grouped by skill, with completed ones marked
- [ ] `/exercises/[slug]`: the exercise and its submit button
- [ ] `/history`: past attempts, with filters for level and skill
- [ ] Quiz result: score, correct answers and a short explanation of each
- [ ] Writing page: live word count, and a draft saved in the browser so a refresh does not lose it

### 4. Starting level
- [ ] A 20-question placement quiz on first login, from easy to hard
- [ ] Suggest a level from the result; the user can change it at any time

## Tests
- Quiz scoring, including unanswered questions
- `content:sync` rejects an invalid file and creates no duplicates when run twice
- User A cannot open user B's attempt
- The answer key is not sent to the browser before submission

## Done when
- [ ] All four menus have exercises
- [ ] Both users have completed at least one exercise of each type
- [ ] Every attempt appears in the history
