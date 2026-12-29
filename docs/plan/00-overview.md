# English Learning Tracker: Overview

A private web app where two people (me and my brother) practise English, get AI feedback, and see whether they are improving.

## Phases

| Phase | Result when finished |
|---|---|
| [1. Foundation and login](phase-1-foundation-and-login.md) | Both of us can log in to the live app |
| [2. Levels and practice](phase-2-levels-and-practice.md) | Four level menus with exercises we can complete |
| [3. AI judge](phase-3-ai-judge.md) | AI scores our writing and explains the mistakes |
| [4. Progress tracker](phase-4-progress-tracker.md) | Charts and a weekly AI report on our improvement |
| [5. Pronunciation](phase-5-pronunciation.md) | We read aloud and see which sounds to fix; dictation trains spelling |
| [6. Conversation](phase-6-conversation.md) | We talk or type with an AI partner and get an honest report |
| [7. Extras](phase-7-extras.md) | Vocabulary review, streaks and more (all optional) |
| [8. Study better](phase-8-study-better.md) | A plan for each day, rewriting a text, and answers explained |

Do them in order. Each phase ends with a "Done when" list and leaves a usable app.

## Do we need a backend?

Yes, a small one, for three reasons:

1. Login and shared access from different devices need a central database.
2. The AI and speech API keys must stay secret. In a frontend-only app, anyone could read them in the browser.
3. History must survive a lost phone or a cleared browser.

It does not need to be a separate project. Next.js holds the pages and the server code in one codebase.

## Tech stack

| Part | Choice | Why |
|---|---|---|
| App and backend | Next.js (App Router) + TypeScript | One project, one language, one deployment |
| Styling | Tailwind CSS | Quick to build, works well on phones |
| Database | PostgreSQL on Neon | Free plan is enough; supports partial unique indexes |
| Database access | Drizzle ORM | Typed queries, SQL migrations, supports partial indexes |
| Login | Own code: argon2id password hash + session table | Username and password only, so an auth library adds more than it saves |
| AI | Claude API through `@anthropic-ai/sdk` | Returns feedback in a fixed structure we can store |
| Pronunciation | Azure Speech, from Phase 5 | Scores each word and sound. Claude cannot hear audio |
| Validation | Zod | Checks both form input and AI output |
| Charts | Recharts | Simple React charts |
| Tests | Vitest, plus Playwright for the main flow | |
| Hosting | Vercel Hobby | Free for personal use |

### Expected cost

- Vercel Hobby and Neon Free: $0. Neon Free gives 1 GB storage and 100 compute hours per month. It sleeps after 5 idle minutes, so the first page load may be slower.
- Claude API: paid per use, and billed separately from a Claude subscription. With Claude Opus 5.6 ($4 input / $20 output per million tokens), one writing check is roughly $0.05, assuming about 2,000 input and 2,000 output tokens. Two people writing once a day is about $3 per month. This is an estimate; Phase 3 records the real token use.
- Conversations (Phase 6): roughly $0.25 for 20 messages, so 3 per week each adds about $7 per month. Also an estimate.
- Azure Speech (Phase 5): the free plan lists 5 hours of speech-to-text per month. Whether that covers pronunciation assessment is unconfirmed, so Phase 5 starts by checking.

Prices and limits were checked in December 2026.

## Levels

| Menu | CEFR level | Focus |
|---|---|---|
| Beginner | A1-A2 | Basic grammar, daily words, short sentences |
| Intermediate | B1-B2 | Tenses, opinions, emails, longer texts |
| Advanced | C1 | Complex grammar, essays, idioms, tone |
| Professional | B2 and above | Work English: meetings, reports, interviews, presentations |

CEFR is the standard international scale from A1 to C2. Professional is a topic area more than a higher level, so it can be used alongside Advanced. All menus stay open; the app only recommends one.

## Main data

| Table | Holds | Added in |
|---|---|---|
| `users` | Username, password hash, current level, timezone, `deleted_at` | Phase 1 |
| `sessions` | Hashed session token, user, expiry | Phase 1 |
| `login_attempts` | Failed logins, for rate limiting | Phase 1 |
| `exercises` | Level, skill, type, title, content | Phase 2 |
| `attempts` | One user's answer to one exercise | Phase 2 |
| `assessments` | AI scores and feedback for one attempt | Phase 3 |
| `mistakes` | One row per mistake, with a category | Phase 3 |
| `progress_reports` | Weekly AI summary | Phase 4 |
| `pronunciation_results` | Scores per recording, word and sound | Phase 5 |
| `conversations`, `messages` | Chats with the AI partner | Phase 6 |
| `words`, `word_reviews`, `mistake_quizzes` | Vocabulary review and personal quizzes | Phase 7 |
| `explanations` | Saved answers to "why is this wrong?", shared by all users | Phase 8 |

## Decisions and assumptions

- **"Partial unique" username** (confirmed) means: unique among active accounts. If an account is deleted, its username can be used again. Upper and lower case count as the same name.
- **No public sign-up** (confirmed). Accounts are created with a script. This stops strangers from spending the AI budget.
- **Each user sees only their own data.** Sharing progress is an optional extra in Phase 7.
- **Recordings are not saved.** Only the scores and text are kept.
- **Web app, not a mobile app.** It must work well at phone width.
