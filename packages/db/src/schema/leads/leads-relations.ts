import { relations } from "drizzle-orm"
import {
  leadsTable,
  leadEnrichmentJobsTable,
} from "./leads-schema"
import { agentsTable } from "../sigma/sigma-schema"
import { charactersTable } from "../character/character-schema"

// Lead relations
export const leadsRelations = relations(leadsTable, ({ one, many }) => ({
  // Belongs to an agent
  agent: one(agentsTable, {
    fields: [leadsTable.agentId],
    references: [agentsTable.id],
  }),
  
  // May have an enriched character
  character: one(charactersTable, {
    fields: [leadsTable.characterId],
    references: [charactersTable.id],
  }),
  
  // Has enrichment jobs
  enrichmentJobs: many(leadEnrichmentJobsTable),
}))

// Agent relations extension (add leads relationship)
export const agentLeadsRelations = relations(agentsTable, ({ many }) => ({
  leads: many(leadsTable),
}))

// Character relations extension (add leads relationship)
export const characterLeadsRelations = relations(charactersTable, ({ many }) => ({
  leads: many(leadsTable),
}))

// Lead enrichment job relations
export const leadEnrichmentJobsRelations = relations(
  leadEnrichmentJobsTable,
  ({ one }) => ({
    lead: one(leadsTable, {
      fields: [leadEnrichmentJobsTable.leadId],
      references: [leadsTable.id],
    }),
  })
)