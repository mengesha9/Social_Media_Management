import {
  boolean,
  date,
  doublePrecision,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  unique,
} from "drizzle-orm/pg-core";

// Fireflies Users - Stores basic Fireflies user metadata
export const firefliesUsersTable = pgTable("fireflies_users", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: text("user_id").unique().notNull(), // Fireflies user ID (external reference)
  email: text("email"),
  name: text("name"),
  isAdmin: boolean("is_admin").notNull().default(false),
  numTranscripts: integer("num_transcripts").notNull().default(0),
  minutesConsumed: integer("minutes_consumed").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// User Conversations Daily - Per-user, per-day breakdown of speaking behavior
export const userConversationsDailyTable = pgTable(
  "user_conversations_daily",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    userId: text("user_id").notNull(),
    date: date("date").notNull(),
    talkListenRatio: doublePrecision("talk_listen_ratio"),
    talkListenPct: doublePrecision("talk_listen_pct"),
    userFillerWords: integer("user_filler_words").default(0),
    userFillerWordsDiffPct: doublePrecision("user_filler_words_diff_pct"),
    userWordsPerMinute: doublePrecision("user_words_per_minute"),
    userQuestions: integer("user_questions").default(0),
    userQuestionsDiffPct: doublePrecision("user_questions_diff_pct"),
    userMonologuesCount: integer("user_monologues_count").default(0),
    userLongestMonologueSec: doublePrecision("user_longest_monologue_sec"),
    totalSpeakDuration: doublePrecision("total_speak_duration"),
    totalSilenceDuration: doublePrecision("total_silence_duration"),
    transcriptUrl: text("transcript_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userDateUnique: unique("user_conversations_daily_user_date_unique").on(
      table.userId,
      table.date
    ),
  })
);

// Team Analytics Daily - Aggregated team metrics, one row per day
export const teamAnalyticsDailyTable = pgTable("team_analytics_daily", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  date: date("date").unique().notNull(),
  averageSentimentPositive: doublePrecision("average_sentiment_positive"),
  averageSentimentNeutral: doublePrecision("average_sentiment_neutral"),
  averageSentimentNegative: doublePrecision("average_sentiment_negative"),
  averageFillerWords: doublePrecision("average_filler_words"),
  averageQuestions: doublePrecision("average_questions"),
  averageTalkListenRatio: doublePrecision("average_talk_listen_ratio"),
  averageWordsPerMinute: doublePrecision("average_words_per_minute"),
  longestMonologueDurationSec: doublePrecision(
    "longest_monologue_duration_sec"
  ),
  totalMeetingsCount: integer("total_meetings_count").notNull().default(0),
  totalMeetingNotesCount: integer("total_meeting_notes_count")
    .notNull()
    .default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Meetings - Meeting-level info, used for drill-downs and detailed views
export const meetingsTable = pgTable("meetings", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: text("user_id"), // Allow null for external participants
  meetingId: text("meeting_id").unique().notNull(),
  transcriptId: text("transcript_id"),
  meetingTitle: text("meeting_title"),
  meetingLink: text("meeting_link"),
  transcriptUrl: text("transcript_url"),
  duration: doublePrecision("duration"),
  date: date("date").notNull(),
  participantEmails: text("participant_emails").array().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
