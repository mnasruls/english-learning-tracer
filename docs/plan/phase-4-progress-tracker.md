# Phase 4: Progress tracker

**Goal:** answer the question "Is my English improving, and what should I practise next?"

## Main rule

**Code calculates the numbers. AI explains them.**

If we ask an AI "did I improve?", it tends to say yes. So the trend comes from stored scores, and the AI receives those results and turns them into advice.

## What we measure

| Measure | Source | Speed of change |
|---|---|---|
| Skill bands (18 steps) | AI assessments | Slow, over months |
| Mistakes per 100 words | `mistakes` and `word_count` | Medium, over weeks |
| Mistakes by category | `mistakes` | Medium |
| Quiz accuracy by skill | `attempts` | Medium |
| Active days and words written | `attempts` | Fast |

Mistakes per 100 words can rise when someone tries harder sentences. Always show it next to the skill bands.

## Tasks

### 1. Calculations
- [x] Compare the last 4 weeks with the 4 weeks before
- [x] Show "not enough data yet" with fewer than 3 writings in either period
- [x] Label each skill `improving`, `steady` or `declining`. A change under 1 step is `steady`, because the AI score itself varies a little
- [x] Group days by the user's own timezone
- [x] Compare only scores with the same model and rubric version. Mark any change of version on the chart

### 2. Monthly checkpoint
- [x] Once a month, offer a checkpoint writing with a similar task and the same word range
- [x] No hints or dictionary; the user confirms this before starting
- [x] Show checkpoints as larger points on the chart. They are the fairest comparison

### 3. Dashboard
- [x] Current level per skill, with its trend label
- [x] Line chart of skill bands over time
- [x] Bar chart of the top 5 mistake categories, compared with the previous period
- [x] First writing and latest writing, side by side
- [x] A useful empty state for new users

### 4. Weekly AI report

`progress_reports`: `id`, `user_id`, `week_start`, `stats` (JSON), `report` (JSON), `model`, `created_at`, unique on (`user_id`, `week_start`)

- [x] Create it when the user first opens the dashboard in a new week. No scheduled job is needed
- [x] Send the AI the calculated stats, plus a few example mistakes from the top categories
- [x] The report contains: what improved, what did not, one repeated mistake with examples, and 3 recommended exercises
- [x] The AI may only recommend exercises from a list we send; check the returned slugs
- [x] Tell the AI to be honest, including when there is no improvement
- [x] Skip the AI call if there was no activity that week

### 5. Level recommendation
- [x] Suggest the next level when the last 2 checkpoints both reach its band
- [x] The user decides; the app never changes the level by itself

## Tests
- Trend labels for improving, steady, declining and too little data
- Week boundaries in different timezones
- Opening the dashboard twice creates only one report
- A recommended exercise that does not exist is removed

## Done when
- [x] The dashboard is correct for a test user with 3 months of sample data
- [x] The weekly report matches the calculated numbers
- [ ] Both users can name their most common mistake from the dashboard
