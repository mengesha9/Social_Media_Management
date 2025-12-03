import { z } from "zod"

export const getAdminAgentStatusSchema = z.object({
  agentIds: z.array(z.string()).optional(),
})

export const startAdminAgentSchema = z.object({
  id: z.string(),
})

export const stopAdminAgentSchema = z.object({
  id: z.string(),
})
