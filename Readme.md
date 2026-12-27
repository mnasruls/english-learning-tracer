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
