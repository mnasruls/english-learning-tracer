import { sql } from "drizzle-orm";
import type { CardInput } from "ts-fsrs";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { AssessmentFeedback } from "../lib/ai/assess";
import { MISTAKE_CATEGORIES } from "../lib/ai/assessment-schema";
import { AI_ERRORS } from "../lib/ai/errors";
import { AI_KINDS } from "../lib/ai/kinds";
import { CORRECTION_MODES } from "../lib/conversation/scenarios";
import type { QuizResultItem } from "../lib/exercises/quiz";
import { EXERCISE_TYPES, SKILLS, type ExerciseContent, type Question } from "../lib/exercises/types";
import { LEVELS } from "../lib/levels";
import type { Explanation } from "../lib/explain/explain-schema";
import type { DictationItem } from "../lib/speech/dictation";
import type { SpokenItem } from "../lib/speech/pronunciation";
import type { Tips } from "../lib/speech/tips-schema";
import type { Report } from "../lib/progress/report-schema";
import type { Stats } from "../lib/progress/stats";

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
    /** Activities per day that keep the streak alive. */
    dailyGoal: integer("daily_goal").notNull().default(1),
    /** Lets the other users see level, streak and activity. Never texts or mistakes. */
    shareProgress: boolean("share_progress").notNull().default(false),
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
export type AttemptAnswer =
  | { kind: "quiz"; result: QuizResultItem[] }
  | { kind: "writing"; text: string }
  | { kind: "dictation"; result: DictationItem[] }
  /** The scores are in `pronunciation_results`. */
  | { kind: "speaking" };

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
    /** The earlier version, when this is a rewrite. Rewrites had help, so they never count in progress. */
    revises: integer().references((): AnyPgColumn => attempts.id, { onDelete: "set null" }),
    answer: jsonb().$type<AttemptAnswer>().notNull(),
    /** 0-100 for work that code can check. */
    score: integer(),
    wordCount: integer("word_count"),
    status: text({ enum: ATTEMPT_STATUSES }).notNull().default("done"),
    /** Why the last AI check failed. */
    error: text({ enum: AI_ERRORS }),
    checkStartedAt: timestamp("check_started_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("attempts_submission_uq").on(t.userId, t.submissionId),
    index("attempts_user_idx").on(t.userId, t.submittedAt),
    index("attempts_revises_idx").on(t.revises),
  ],
);

/** One row per AI request: counts towards the daily limit and shows the real cost. */
export const aiUsage = pgTable(
  "ai_usage",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text({ enum: AI_KINDS }).notNull(),
    model: text(),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    createdAt: createdAt(),
  },
  (t) => [index("ai_usage_user_idx").on(t.userId, t.kind, t.createdAt)],
);

export const assessments = pgTable(
  "assessments",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    attemptId: integer("attempt_id")
      .unique()
      .references(() => attempts.id, { onDelete: "cascade" }),
    conversationId: integer("conversation_id")
      .unique()
      .references((): AnyPgColumn => conversations.id, { onDelete: "cascade" }),
    /** Steps 1-18, from A1 low to C2 high. */
    grammar: integer().notNull(),
    vocabulary: integer().notNull(),
    clarity: integer().notNull(),
    task: integer().notNull(),
    feedback: jsonb().$type<AssessmentFeedback>().notNull(),
    model: text().notNull(),
    rubricVersion: integer("rubric_version").notNull(),
    inputTokens: integer("input_tokens").notNull(),
    outputTokens: integer("output_tokens").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("assessments_user_idx").on(t.userId, t.createdAt),
    check("assessments_one_source", sql`num_nonnulls(${t.attemptId}, ${t.conversationId}) = 1`),
  ],
);

export const mistakes = pgTable(
  "mistakes",
  {
    id: id(),
    assessmentId: integer("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: text({ enum: MISTAKE_CATEGORIES }).notNull(),
    original: text().notNull(),
    correction: text().notNull(),
    explanation: text().notNull(),
  },
  (t) => [
    index("mistakes_assessment_idx").on(t.assessmentId),
    index("mistakes_user_idx").on(t.userId, t.category),
  ],
);

export const progressReports = pgTable(
  "progress_reports",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Monday of the week the report is about. */
    weekStart: date("week_start").notNull(),
    stats: jsonb().$type<{ week: Stats; fourWeeks: Stats }>().notNull(),
    /** Empty while the AI is writing it. */
    report: jsonb().$type<Report>(),
    model: text(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("progress_reports_week_uq").on(t.userId, t.weekStart)],
);

/** Only scores are kept, never the recording. */
export const pronunciationResults = pgTable(
  "pronunciation_results",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    attemptId: integer("attempt_id")
      .unique()
      .references(() => attempts.id, { onDelete: "cascade" }),
    conversationId: integer("conversation_id")
      .unique()
      .references((): AnyPgColumn => conversations.id, { onDelete: "cascade" }),
    /** Averages, 0-100. */
    accuracy: integer().notNull(),
    fluency: integer().notNull(),
    completeness: integer().notNull(),
    details: jsonb().$type<SpokenItem[]>().notNull(),
    tips: jsonb().$type<Tips>(),
    createdAt: createdAt(),
  },
  (t) => [
    index("pronunciation_results_user_idx").on(t.userId, t.createdAt),
    check("pronunciation_results_one_source", sql`num_nonnulls(${t.attemptId}, ${t.conversationId}) = 1`),
  ],
);

export const CONVERSATION_STATUSES = ["active", "pending", "done", "failed"] as const;

export const conversations = pgTable(
  "conversations",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    level: text({ enum: LEVELS }).notNull(),
    title: text().notNull(),
    correctionMode: text("correction_mode", { enum: CORRECTION_MODES }).notNull(),
    /** Saved at the start: the AI's earlier thinking is only valid with exactly the same instructions. */
    system: text().notNull(),
    /** `active` while talking; the others describe the final report. */
    status: text({ enum: CONVERSATION_STATUSES }).notNull().default("active"),
    error: text({ enum: AI_ERRORS }),
    checkStartedAt: timestamp("check_started_at", { withTimezone: true }),
    replyStartedAt: timestamp("reply_started_at", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [index("conversations_user_idx").on(t.userId, t.startedAt)],
);

export const messages = pgTable(
  "messages",
  {
    id: id(),
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text({ enum: ["user", "assistant"] }).notNull(),
    text: text().notNull(),
    /** The AI's full answer, sent back unchanged in the next request. */
    content: jsonb().$type<unknown[]>(),
    inputMode: text("input_mode", { enum: ["text", "voice"] }).notNull().default("text"),
    pronunciation: jsonb().$type<SpokenItem>(),
    createdAt: createdAt(),
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.id)],
);

export const words = pgTable(
  "words",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    word: text().notNull(),
    meaning: text().notNull().default(""),
    example: text().notNull().default(""),
    /** When the word should be reviewed next. */
    due: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** The memory state that ts-fsrs keeps for this word. */
    card: jsonb().$type<CardInput>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("words_user_word_uq").on(t.userId, sql`lower(${t.word})`),
    index("words_due_idx").on(t.userId, t.due),
  ],
);

export const wordReviews = pgTable(
  "word_reviews",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    wordId: integer("word_id").references(() => words.id, { onDelete: "set null" }),
    rating: integer().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("word_reviews_user_idx").on(t.userId, t.createdAt)],
);

/** Quizzes written by the AI from the user's own mistakes. */
export const mistakeQuizzes = pgTable(
  "mistake_quizzes",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: text({ enum: MISTAKE_CATEGORIES }).notNull(),
    rule: text().notNull(),
    questions: jsonb().$type<Question[]>().notNull(),
    result: jsonb().$type<QuizResultItem[]>(),
    /** Questions that the user reported as wrong. They do not count. */
    reported: jsonb().$type<number[]>().notNull().default([]),
    createdAt: createdAt(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
  },
  (t) => [index("mistake_quizzes_user_idx").on(t.userId, t.createdAt)],
);

/** Answers to "why is this wrong?". The key is made from the question, so nobody pays twice for the same one. */
export const explanations = pgTable("explanations", {
  key: text().primaryKey(),
  explanation: jsonb().$type<Explanation>().notNull(),
  model: text().notNull(),
  createdAt: createdAt(),
});
