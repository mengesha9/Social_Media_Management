import {
  pgTable,
  text,
  timestamp,
  uuid,
  jsonb,
  pgEnum,
} from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"
import { charactersTable } from "../character/character-schema"

// Lead enrichment status enum
export const leadEnrichmentStatusEnum = pgEnum("lead_enrichment_status", [
  "pending",     // Identified as lead but not enriched yet
  "enriching",   // Currently being enriched
  "enriched",    // Successfully enriched with character data
  "failed",      // Enrichment failed
  "error",       // Error during enrichment process
])

// Lead source enum - how the lead was identified
export const leadSourceEnum = pgEnum("lead_source", [
  "like",        // Agent liked their tweet
  "reply",       // Agent replied to their tweet
  "quote",       // Agent quoted their tweet
  "mention",     // They mentioned the agent
  "timeline",    // Found in agent's timeline
])

// Leads table - tracks Twitter users that agents have interacted with
export const leadsTable = pgTable("leads", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  
  // Agent relationship
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  
  // Twitter user identification
  twitterUserId: text("twitter_user_id").notNull(),
  twitterUsername: text("twitter_username").notNull(),
  
  // Lead metadata
  source: leadSourceEnum("source").notNull(),
  enrichmentStatus: leadEnrichmentStatusEnum("enrichment_status")
    .notNull()
    .default("pending"),
  
  // Twitter profile data captured at time of interaction
  profileData: jsonb("profile_data"), // Store Tweet object data
  
  // Enriched character data (if enriched)
  characterId: uuid("character_id").references(() => charactersTable.id, {
    onDelete: "set null",
  }),
  
  // Enrichment metadata
  enrichmentData: jsonb("enrichment_data"), // Store enriched insights
  enrichmentError: text("enrichment_error"), // Error message if failed
  enrichedAt: timestamp("enriched_at"),
  
  // Last interaction tracking
  lastInteractionAt: timestamp("last_interaction_at").notNull(),
  lastInteractionType: leadSourceEnum("last_interaction_type").notNull(),
  
  // Timestamps
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})

// Lead enrichment jobs table - tracks enrichment progress
export const leadEnrichmentJobsTable = pgTable("lead_enrichment_jobs", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  
  // Lead relationship
  leadId: uuid("lead_id")
    .references(() => leadsTable.id, { onDelete: "cascade" })
    .notNull(),
  
  // Job status
  status: leadEnrichmentStatusEnum("status").notNull().default("enriching"),
  
  // Progress tracking (similar to onboarding progress)
  progressData: jsonb("progress_data"), // Store progress steps
  
  // Error tracking
  errorDetails: jsonb("error_details"),
  
  // Timing
  startedAt: timestamp("started_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
  
  // Timestamps
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})

// Index for efficient queries
// CREATE INDEX leads_agent_twitter_user_unique ON leads (agent_id, twitter_user_id);
// CREATE INDEX leads_agent_status ON leads (agent_id, enrichment_status);
// CREATE INDEX leads_last_interaction ON leads (agent_id, last_interaction_at DESC);