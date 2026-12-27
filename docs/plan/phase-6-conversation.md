# Phase 6: Conversation

**Goal:** a Conversation menu where you talk or type with an AI partner, then get an honest report.

## What the user sees

1. Choose a situation, or enter your own topic
2. Talk by typing or by microphone. The AI replies with text and voice
3. Press "Finish" to get the report

| Level | Example situations |
|---|---|
| Beginner | Ordering food, introducing yourself, asking the way |
| Intermediate | Travel problems, giving an opinion, phoning for an appointment |
| Advanced | Debate, telling a story, discussing the news |
| Professional | Job interview, daily stand-up, negotiation, giving feedback |

## Correction modes

- **At the end (default):** the conversation flows, and all corrections come in the report
- **As I go:** one short correction under a message, for the most important mistake only

## The final report

- Grammar and vocabulary: bands and mistakes, using the Phase 3 structure and rubric
- Spelling: typed messages only. Spoken words have no spelling to judge
- Pronunciation: spoken messages only, using Phase 5
- Whether you answered naturally and kept the conversation going
- Three better ways to say something you said
- One thing to practise next

## Tasks

### 1. Database

`conversations`: `id`, `user_id`, `level`, `scenario`, `correction_mode`, `status`, `started_at`, `finished_at`

`messages`: `id`, `conversation_id`, `role`, `content` (JSON), `input_mode` (`text` or `voice`), `created_at`

- [ ] Allow `assessments` to belong to a conversation as well as an attempt, but always exactly one of them

### 2. Text conversation
- [ ] Build this first; voice comes after it works
- [ ] Set the AI's role, level and reply length: 1-3 sentences, usually ending with a question
- [ ] Stream replies, with `low` effort for speed
- [ ] Keep the history append-only and send earlier AI replies back unchanged, as the Claude API requires
- [ ] Use prompt caching, because each turn sends the whole conversation again
- [ ] Limit: 20 user messages per conversation, 2 conversations per day

### 3. Voice
- [ ] Record, convert to text, and show the text before sending
- [ ] Let the user say "that is not what I said" and record again. Otherwise a listening error looks like a grammar mistake
- [ ] Warn that speech-to-text can silently fix small grammar mistakes, so spoken grammar feedback is less complete
- [ ] Score pronunciation using the recognised text as the reference
- [ ] Play the AI reply aloud, with replay and slow buttons

### 4. Report and dashboard
- [ ] Judge only the user's messages, never the AI's
- [ ] Do not mark natural spoken English, such as short answers, as mistakes
- [ ] Add results to the dashboard, but keep writing and conversation separate. People make different mistakes when they speak

## Tests
- Message and daily limits are enforced
- User A cannot open user B's conversation
- Spoken messages never create spelling mistakes
- A failed reply can be retried without losing the conversation

## Done when
- [ ] Both users have finished one typed and one spoken conversation
- [ ] The report's corrections are quoted from what the user really said
- [ ] The real cost per conversation is known
