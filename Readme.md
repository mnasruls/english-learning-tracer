# English Learning Tracker

A private web app for two people to practise English, get AI feedback, and see their progress. The plan is in [docs/plan](docs/plan/00-overview.md).

## Run it locally

You need Node.js 22 or newer, and Docker.

```sh
npm install
cp .env.example .env
npm run db:up            # start PostgreSQL
npm run db:migrate
npm run content:sync     # load the exercises from content/
npm run user:create      # once per person
npm run dev              # http://localhost:3000
```

Forgot a password? Run `npm run user:reset-password`.

## Checks

```sh
npm run lint
npm run typecheck
npm test                                # uses the local PostgreSQL
npm run build && npm run test:e2e       # uses Google Chrome
```

## Lessons and exercises

Exercises are JSON files in `content/<level>/`. Edit them, then run `npm run content:sync`. The command checks every file before it saves anything. Removing an entry hides the exercise but keeps old results.

Lessons are in `content/lessons/<level>.json`. They are part of the app, so they need no sync. Each lesson lists the exercises that practise it in `practice`; `npm test` checks that those exist.

## AI feedback

Writing is checked by the Claude API. Create an API key in the [Claude Console](https://platform.claude.com), set a monthly spend limit there, and put the key in `.env` as `ANTHROPIC_API_KEY`. The default model, `claude-opus-5-6`, requires Anthropic to keep requests for 30 days.

`npm run ai:check` measures how accurate and steady the judge is. It costs roughly $2. Run it before you trust the scores, and again after you change the model or `src/lib/ai/rubric.ts`. The samples in `scripts/ai-samples.json` were written for this project to match each level; they are not official exam texts.

## Pronunciation

Recordings are scored by [Azure Speech](https://azure.microsoft.com/products/ai-services/ai-speech). Create a Speech resource and set `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`. Audio goes from the browser straight to Azure; this app stores only the scores. Browsers allow the microphone only on `https://` or `localhost`.

## Put it online

The app fits in the free plans of [Neon](https://neon.com) (database) and [Vercel](https://vercel.com) (hosting).

1. Create a Neon project. Copy its **pooled** connection string.
2. Prepare the database from your computer. Variables set in the shell win over `.env`:

   ```sh
   export DATABASE_URL='postgres://…'
   npm run db:migrate
   npm run content:sync
   npm run user:create      # once per person
   unset DATABASE_URL
   ```

3. Import the GitHub repository in Vercel and add the environment variables from `.env.example`: `DATABASE_URL`, `ANTHROPIC_API_KEY`, `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`. Never give them a name that starts with `NEXT_PUBLIC_`.
4. On your phone, open the site and choose "Add to Home Screen".

After an update that adds a file to `drizzle/` or changes `content/`, repeat the two database commands in step 2.

## What the AI really costs

Every AI request is saved with its token counts:

```sql
SELECT kind, model, count(*), sum(input_tokens) AS input, sum(output_tokens) AS output
FROM ai_usage GROUP BY kind, model;
```

The limits per person per day are in `src/lib/ai/kinds.ts`.
