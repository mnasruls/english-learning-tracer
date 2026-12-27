# Phase 1: Foundation and login

**Goal:** both users can log in to the deployed app and see an empty dashboard.

## Tasks

### 1. Project setup
- [x] Create the Next.js app in this repo with TypeScript, Tailwind and ESLint
- [x] Extend `.gitignore`: `node_modules`, `.next`, `.env*`, but keep `.env.example` tracked
- [x] Add `docker-compose.yml` with PostgreSQL for local development
- [x] Add Drizzle and the first migration
- [x] Add scripts: `dev`, `build`, `lint`, `test`, `db:generate`, `db:migrate`

### 2. Database

`users`: `id`, `username`, `password_hash`, `current_level`, `timezone`, `created_at`, `deleted_at`

`sessions`: `id`, `user_id`, `token_hash`, `expires_at`, `created_at`

`login_attempts`: `id`, `username`, `ip`, `created_at`

The partial unique index:

```sql
CREATE UNIQUE INDEX users_username_active_uq
  ON users (lower(username))
  WHERE deleted_at IS NULL;
```

### 3. Login
- [x] `npm run user:create` asks for a username and password
- [x] `npm run user:reset-password` replaces "forgot password", since we store no email
- [x] Username: 3-20 characters, letters, numbers and `_`. Password: at least 10 characters
- [x] Hash passwords with argon2id
- [x] On login, create a random 32-byte token. Put it in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie and store only its SHA-256 hash
- [x] Sessions last 30 days. Logout deletes the session row; a password reset deletes all of that user's sessions
- [x] Block a username for 15 minutes after 5 failed logins, and an IP after 20 (we share one IP at home)
- [x] Show the same error for a wrong username and a wrong password

### 4. Protection
- [x] One `requireUser()` helper, called by every private page, server action and API route
- [x] Every query for user data filters by the logged-in user's id, never by an id sent from the browser

### 5. Layout and deployment
- [x] Login page, and a dashboard with navigation for the four levels. Conversation joins the menu in Phase 6
- [ ] Create the Neon database and Vercel project, then set the environment variables
- [ ] Run migrations against Neon and create both accounts

## Tests
- `Budi` and `budi` cannot both be active
- A username can be reused after its account is deleted
- Wrong password, expired session and logged-out session are all rejected
- The sixth login attempt within 15 minutes is blocked

## Done when
- [ ] Both users can log in on their own phone
- [x] Opening a private page while logged out redirects to login
- [x] Tests pass
