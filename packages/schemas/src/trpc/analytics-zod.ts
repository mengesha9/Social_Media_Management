import { agentClientEnum } from "@squib/db"
import { z } from "zod"

export const getCadenceSchema = z.object({
  agentId: z.string(),
  platform: z.enum(agentClientEnum.enumValues as [string, ...string[]]),
})

export const recomputeCadenceSchema = z.object({
  agentId: z.string(),
  platform: z.enum(agentClientEnum.enumValues as [string, ...string[]]),
  lookbackDays: z.number().positive().optional(),
})
