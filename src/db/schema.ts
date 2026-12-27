import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { QuizResultItem } from "../lib/exercises/quiz";
import { EXERCISE_TYPES, SKILLS, type ExerciseContent } from "../lib/exercises/types";
import { LEVELS } from "../lib/levels";

const id = () => integer().primaryKey().generatedAlwaysAsIdentity();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable(
  "users",
  {
    id: id(),
    username: text().notNull(),
    passwordHash: text("password_hash").notNull(),
    currentLevel: text("current_level", { enum: LEVELS }).notNull().default("beginner"),
    timezone: text().notNull().default("UTC"),
    /** Empty until the user takes or skips the placement test. */
    placedAt: timestamp("placed_at", { withTimezone: true }),
    createdAt: createdAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    // Unique among active accounts only, so a deleted account's name can be reused.
    uniqueIndex("users_username_active_uq")
      .on(sql`lower(${t.username})`)
      .where(sql`${t.deletedAt} is null`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** Failed (or still running) logins. Cleared when the login succeeds. */
export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: id(),
    username: text().notNull(),
    ip: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("login_attempts_username_idx").on(t.username, t.createdAt),
    index("login_attempts_ip_idx").on(t.ip, t.createdAt),
  ],
);

export const exercises = pgTable(
  "exercises",
  {
    id: id(),
    slug: text().notNull().unique(),
    level: text({ enum: LEVELS }).notNull(),
    skill: text({ enum: SKILLS }).notNull(),
    type: text({ enum: EXERCISE_TYPES }).notNull(),
    title: text().notNull(),
    content: jsonb().$type<ExerciseContent>().notNull(),
    isCheckpoint: boolean("is_checkpoint").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [index("exercises_level_idx").on(t.level)],
);

/** `result` keeps the questions as they were, so later content changes do not alter history. */
export type AttemptAnswer = { kind: "quiz"; result: QuizResultItem[] } | { kind: "writing"; text: string };

export const ATTEMPT_STATUSES = ["pending", "done", "failed"] as const;

export const attempts = pgTable(
  "attempts",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id),
    /** Made by the browser once per form, so sending a form twice saves it once. */
    submissionId: uuid("submission_id").notNull(),
    answer: jsonb().$type<AttemptAnswer>().notNull(),
    /** 0-100 for work that code can check. */
    score: integer(),
    wordCount: integer("word_count"),
    status: text({ enum: ATTEMPT_STATUSES }).notNull().default("done"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("attempts_submission_uq").on(t.userId, t.submissionId),
    index("attempts_user_idx").on(t.userId, t.submittedAt),
  ],
);
