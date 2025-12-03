import { z } from "zod"
import { actionStatusEnum } from "@squib/db"

export const lengthOverrideSchema = z.object({
  min: z.number(),
  max: z.number(),
})

export const approveActionSchema = z.object({
  id: z.string(),
  time: z.union([z.string(), z.literal("instant"), z.literal("auto")]).optional(),
  lengthOverride: lengthOverrideSchema.optional(),
  flairId: z.string().optional(),
  flairText: z.string().optional(),
})

export const updateActionStatusSchema = z.object({
  id: z.string(),
  status: z.enum(actionStatusEnum.enumValues),
  postAt: z.string().optional(),
})

export const getScheduledActionsSchema = z.object({
  agentId: z.string(),
})

export const getActionInfoSchema = z.object({
  id: z.string(),
})

export const getAgentTimezoneSchema = z.object({
  agentId: z.string(),
})

export const flagActionSchema = z.object({
  id: z.string(),
  reason: z.string().max(1500).optional(),
})

export const resolveFlaggedActionSchema = z.object({
  id: z.string(),
  resolution: z.string().default("pending"),
  resolutionReason: z.string().max(1500).optional(),
})

export const regenerateActionSchema = z.object({
  id: z.string(),
  lengthOverride: lengthOverrideSchema.optional(),
})

export const rewriteTextSchema = z.object({
  selectedText: z.string(),
  fullText: z.string(),
  context: z.string(),
  customPrompt: z.string(),
})

export const cancelScheduledActionSchema = z.object({
  id: z.string(),
})

export const rejectActionSchema = z.object({
  id: z.string(),
  rejectionReason: z.string().optional(),
})
