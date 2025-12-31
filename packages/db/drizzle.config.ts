import { defineConfig } from "drizzle-kit"
import { config } from "dotenv"
import { resolve } from "path"

config({ path: resolve(__dirname, "../../.env") })

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set in environment variables")
}

const SCHEMA_ROUTES = [
  "./src/schema/dumps/linkedin-dump-schema.ts",
  "./src/schema/dumps/linkedin-keyword-searches-schema.ts",
  "./src/schema/dumps/linkedin-scrape-jobs-schema.ts",
  "./src/schema/dumps/linkedin-scrape-logs-schema.ts",
  "./src/schema/actions/action-classification-schema.ts",
  "./src/schema/actions/action-relations.ts",
  "./src/schema/actions/action-schema.ts",
  "./src/schema/agency/agency-schema.ts",
  "./src/schema/character/character-schema.ts",
  "./src/schema/character/character-curation-schema.ts",
  "./src/schema/character/character-relations.ts",
  "./src/schema/community/community-schema.ts",
  "./src/schema/crm/crm-schema.ts",
  "./src/schema/crm/crm-relations.ts",
  "./src/schema/crm/cal-booking-schema.ts",
  "./src/schema/crm/cal-booking-relations.ts",
  "./src/schema/crm/meeting-assignment-schema.ts",
  "./src/schema/crm/meeting-assignment-relations.ts",
  "./src/schema/crm/contact-links-schema.ts",
  "./src/schema/crm/contact-links-relations.ts",
  "./src/schema/growth/follow-schema.ts",
  "./src/schema/metrics/metrics-schema.ts",
  "./src/schema/notifications/notification-schema.ts",
  "./src/schema/notifications/notification-relations.ts",
  "./src/schema/referrals/referral-schema.ts",
  "./src/schema/review/review-schema.ts",
  "./src/schema/tracking/blog-schema.ts",
  "./src/schema/tracking/blog-relations.ts",
  "./src/schema/tracking/business-tracking-schema.ts",
  "./src/schema/tracking/inbound-contact-schema.ts",
  "./src/schema/tracking/newsletter-schema.ts",
  "./src/schema/user/user-schema.ts",
  "./src/schema/user/user-relations.ts",
  "./src/schema/user/user-media-schema.ts",
  "./src/schema/dumps/tweet-dump-schema.ts",
  "./src/schema/tracking/post-feedback-schema.ts",
  "./src/schema/images/images-schema.ts",
  "./src/schema/engagement/engagement-schema.ts",
  "./src/schema/videos/videos-schema.ts",
  "./src/schema/leads/leads-schema.ts",
  "./src/schema/leads/leads-relations.ts",
  "./src/schema/onboarding/onboarding-schema.ts",
  "./src/schema/tracking/agent-feedback-schema.ts",
  "./src/schema/support/support-schema.ts",
  "./src/schema/errors/errors-schema.ts",
  "./src/schema/sigma/sigma-schema.ts",
  "./src/schema/sigma/daily-topics-schema.ts",
  "./src/schema/sigma/dm-lists-schema.ts",
  "./src/schema/sigma/dm-targets-schema.ts",
  "./src/schema/shared/enums-schema.ts",
  "./src/schema/tracking/slack-invitation-schema.ts",
  "./src/schema/retention/retention-schema.ts",
  "./src/schema/retention/email-bounces-schema.ts",
  "./src/schema/reports/daily-reports-schema.ts",
  "./src/schema/reports/daily-reports-relations.ts",
  "./src/schema/tracking/linkedin-schema.ts",
  "./src/schema/lead-magnet/brand-audit-schema.ts",
  "./src/schema/tracking/twitter-user-schema.ts",
  "./src/schema/scheduling/scheduling-schema.ts",
  "./src/schema/timeline/timeline-pool-schema.ts",
  "./src/schema/webhook-events/webhook-events-schema.ts",
]

export default defineConfig({
  schema: SCHEMA_ROUTES,
  out: "../../supabase/migrations",
  dialect: "postgresql",
  schemaFilter: ["public"],
  tablesFilter: "*",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  migrations: {
    prefix: "timestamp",
    table: "__drizzle_migrations__",
    schema: "public",
  },
})
