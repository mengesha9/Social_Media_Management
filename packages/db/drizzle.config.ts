import { defineConfig } from "drizzle-kit"

import { config } from "dotenv"

config()

const SCHEMA_ROUTES = [
  "./src/schema/actions/action-schema.ts",
  "./src/schema/character/character-schema.ts",
  "./src/schema/character/character-curation-schema.ts",
  "./src/schema/character/character-relations.ts",
  "./src/schema/crm/crm-schema.ts",
  "./src/schema/crm/crm-relations.ts",
  "./src/schema/crm/cal-booking-schema.ts",
  "./src/schema/crm/cal-booking-relations.ts",
  "./src/schema/crm/meeting-assignment-schema.ts",
  "./src/schema/crm/meeting-assignment-relations.ts",
  "./src/schema/crm/contact-links-schema.ts",
  "./src/schema/crm/contact-links-relations.ts",
  "./src/schema/metrics/metrics-schema.ts",
  "./src/schema/notifications/notification-schema.ts",
  "./src/schema/notifications/notification-relations.ts",
  "./src/schema/tracking/blog-schema.ts",
  "./src/schema/tracking/business-tracking-schema.ts",
  "./src/schema/tracking/inbound-contact-schema.ts",
  "./src/schema/tracking/newsletter-schema.ts",
  "./src/schema/user/user-schema.ts",
  "./src/schema/user/user-relations.ts",
  "./src/schema/dumps/tweet-dump-schema.ts",
  "./src/schema/tracking/post-feedback-schema.ts",
  "./src/schema/images/images-schema.ts",
  "./src/schema/leads/leads-schema.ts",
  "./src/schema/leads/leads-relations.ts",
  "./src/schema/onboarding/onboarding-schema.ts",
  "./src/schema/admin-dashboard/fireflies-schema.ts",
  "./src/schema/tracking/agent-feedback-schema.ts",
  "./src/schema/support/support-schema.ts",
  "./src/schema/errors/errors-schema.ts",
  "./src/schema/sigma/sigma-schema.ts",
  "./src/schema/shared/enums-schema.ts",
  "./src/schema/tracking/slack-invitation-schema.ts",
  "./src/schema/retention/retention-schema.ts",
  "./src/schema/retention/email-bounces-schema.ts",
  "./src/schema/reports/daily-reports-schema.ts",
  "./src/schema/reports/daily-reports-relations.ts",
  "./src/schema/tracking/linkedin-schema.ts",
  "./src/schema/tracking/twitter-user-schema.ts",
  "./src/schema/scheduling/scheduling-schema.ts",
  "./src/schema/timeline/timeline-pool-schema.ts",
  "./src/schema/user/user-media-schema.ts",
]

export default defineConfig({
  schema: SCHEMA_ROUTES,
  out: "../../supabase/migrations",
  dialect: "postgresql",
  schemaFilter: ["public"],
  tablesFilter: "*",
  migrations: {
    prefix: "timestamp",
    table: "__drizzle_migrations__",
    schema: "public",
  },
})
