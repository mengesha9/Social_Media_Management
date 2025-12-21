import { z } from "zod"

export const createDMListSchema = z.object({
  agentId: z.string(),
  name: z.string().min(1).max(255),
  messagingFocus: z.string().optional(),
  autoDiscoverTargets: z.boolean().optional().default(false),
})

export const updateDMListSchema = z.object({
  listId: z.string(),
  name: z.string().min(1).max(255).optional(),
  messagingFocus: z.string().optional(),
  autoDiscoverTargets: z.boolean().optional(),
})

export const deleteDMListSchema = z.object({
  listId: z.string(),
})

export const getDMListSchema = z.object({
  listId: z.string(),
})

export const getDMListsSchema = z.object({
  agentId: z.string(),
})

export const addDMTargetSchema = z.object({
  listId: z.string(),
  handle: z
    .string()
    .min(1)
    .max(15)
    .regex(/^[a-zA-Z0-9_]+$/, "Handle must be alphanumeric with underscores only"),
  name: z.string().optional(),
  profileUrl: z.string().url().optional(),
})

export const removeDMTargetSchema = z.object({
  targetId: z.string(),
})

export const updateDMTargetSchema = z.object({
  targetId: z.string(),
  name: z.string().optional(),
  profileUrl: z.string().url().optional(),
})

export const getDMTargetsSchema = z.object({
  listId: z.string(),
  status: z.enum(["pending", "sent", "failed"]).optional(),
  limit: z.number().min(1).max(100).optional().default(50),
  offset: z.number().min(0).optional().default(0),
})

export const uploadTargetsCSVSchema = z.object({
  listId: z.string(),
  csvData: z.string(),
})

export const discoverTargetsSchema = z.object({
  listId: z.string(),
})
