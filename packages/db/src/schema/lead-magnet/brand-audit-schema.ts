import { pgTable, text, timestamp, uuid, jsonb, pgEnum, integer } from "drizzle-orm/pg-core"

// Enum for audit status
export const brandAuditStatusEnum = pgEnum("brand_audit_status", [
  "pending",
  "scraping",
  "analyzing",
  "completed",
  "failed",
])

// Enum for platform types
export const brandAuditPlatformEnum = pgEnum("brand_audit_platform", ["linkedin", "twitter"])

// Main brand audit table
export const brandAuditsTable = pgTable("brand_audits", {
  id: uuid("id").primaryKey().defaultRandom(),
  platform: brandAuditPlatformEnum("platform").notNull(),
  profileUrl: text("profile_url").notNull(),
  email: text("email"), // Optional email for follow-up
  
  // Status tracking
  status: brandAuditStatusEnum("status").notNull().default("pending"),
  error: text("error"),
  
  // Scraped profile data
  profileData: jsonb("profile_data"), // Raw scraped profile data
  postsData: jsonb("posts_data"), // Raw scraped posts data
  
  // Analysis results
  analysisResults: jsonb("analysis_results").$type<{
    voiceConsistency: {
      score: number // 0-100
      details: string
      examples: string[]
      keyExamples?: {
        title: string
        description: string
      }[]
    }
    contentMixCadence: {
      score: number
      details: string
      thoughtLeadershipRatio: number
      promoRatio: number
      postingFrequency: number
    }
    engagementQuality: {
      score: number
      details: string
      meaningfulCommentsRatio: number
      avgCommentDepth: number
      replyLatency: number
    }
    audienceGrowth: {
      score: number
      details: string
      growthVelocity: number
      benchmark: number
    }
    conversationOwnership: {
      score: number
      details: string
      shareOfVoice: number
      targetKeywords: string[]
    }
    leadCapturePath: {
      score: number
      details: string
      ctaPresence: boolean
      ctaTypes: string[]
    }
    overallScore: number
    summary: string
    recommendations: string[]
    highlevelSummary: string
    summaryReport: {
      analysis: string
      strengths: string[]
      improvements: string[]
      actionItems: string[]
    }
  }>(),
  
  // Timestamps
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { mode: "date" }),
  
  // Job tracking
  scrapingJobId: text("scraping_job_id"), // For BrightData/scraping job tracking
})

// Type exports
export type BrandAudit = typeof brandAuditsTable.$inferSelect
export type NewBrandAudit = typeof brandAuditsTable.$inferInsert

// Brand audit analytics table (for tracking conversions)
export const brandAuditAnalyticsTable = pgTable("brand_audit_analytics", {
  id: uuid("id").primaryKey().defaultRandom(),
  auditId: uuid("audit_id").notNull().references(() => brandAuditsTable.id),
  
  // User actions
  viewedResults: timestamp("viewed_results", { mode: "date" }),
  clickedCTA: timestamp("clicked_cta", { mode: "date" }),
  bookedDemo: timestamp("booked_demo", { mode: "date" }),
  
  // Engagement metrics
  timeSpentSeconds: integer("time_spent_seconds"),
  shareClicked: timestamp("share_clicked", { mode: "date" }),
  
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
})