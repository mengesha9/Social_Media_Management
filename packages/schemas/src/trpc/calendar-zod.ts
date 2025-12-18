import { actionStatusEnum, agentClientEnum } from "@squib/db"
import { z } from "zod"

export const getCalendarEntriesSchema = z.object({
  agentId: z.string(),
  startDate: z.string().optional(), // ISO date string
  endDate: z.string().optional(), // ISO date string
  platform: z.enum(agentClientEnum.enumValues as [string, ...string[]]).optional(),
  type: z.string().optional(), // Comma-separated action types
  status: z.string().optional(), // Comma-separated statuses
  limit: z.number().min(1).max(1000).optional().default(500),
  offset: z.number().min(0).optional().default(0),
  includeCount: z.boolean().optional().default(false),
})

export const clearCalendarSchema = z.object({
  agentId: z.string(),
  platform: z.enum(agentClientEnum.enumValues as [string, ...string[]]).optional(),
  startDate: z.string().optional(), // ISO date string
  endDate: z.string().optional(), // ISO date string
})

export const updateCalendarEntrySchema = z.object({
  id: z.string(),
  postAt: z.string().nullable().optional(), // ISO date string or null
  status: z.enum(actionStatusEnum.enumValues as [string, ...string[]]).optional(),
  data: z.any().optional(), // Action data can be any shape
})

export const deleteCalendarEntrySchema = z.object({
  id: z.string(),
})

export const generateCalendarEntrySchema = z.object({
  id: z.string(),
})

export const approveCalendarEntrySchema = z.object({
  id: z.string(),
})

export const rejectCalendarEntrySchema = z.object({
  id: z.string(),
  reason: z.string().optional(),
})

export const scheduleCalendarEntrySchema = z.object({
  id: z.string(),
  postAt: z.string(), // ISO date string (required)
})

export const exportCalendarSchema = z.object({
  agentId: z.string(),
  startDate: z.string().optional(), // ISO date string
  endDate: z.string().optional(), // ISO date string
  platform: z.enum(agentClientEnum.enumValues as [string, ...string[]]).optional(),
})
