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

## Exercises

Exercises are JSON files in `content/<level>/`. Edit them, then run `npm run content:sync`. The command checks every file before it saves anything. Removing an entry hides the exercise but keeps old results.

## AI feedback

Writing is checked by the Claude API. Create an API key in the [Claude Console](https://platform.claude.com), set a monthly spend limit there, and put the key in `.env` as `ANTHROPIC_API_KEY`. The default model, `claude-opus-5-6`, requires Anthropic to keep requests for 30 days.

`npm run ai:check` measures how accurate and steady the judge is. It costs roughly $2. Run it before you trust the scores, and again after you change the model or `src/lib/ai/rubric.ts`. The samples in `scripts/ai-samples.json` were written for this project to match each level; they are not official exam texts.

## Pronunciation

Recordings are scored by [Azure Speech](https://azure.microsoft.com/products/ai-services/ai-speech). Create a Speech resource and set `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`. Audio goes from the browser straight to Azure; this app stores only the scores. Browsers allow the microphone only on `https://` or `localhost`.
