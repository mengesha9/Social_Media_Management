import { z } from "zod"

export const uploadManualFollowCandidatesSchema = z.object({
  agentId: z.string(),
  usernames: z.array(z.string()).optional(),
  userIds: z.array(z.string()).optional(),
  label: z.string().optional(),
})

export const getFollowSettingsSchema = z.object({
  agentId: z.string(),
})

export const updateFollowSettingsSchema = z.object({
  agentId: z.string(),
  patch: z.record(z.unknown()),
})

export const setWhitelistSchema = z.object({
  agentId: z.string(),
  targetUserId: z.string().optional(),
  targetUsername: z.string().optional(),
  isWhitelisted: z.boolean(),
  reason: z.string().optional(),
})

export const getWhitelistedUsersSchema = z.object({
  agentId: z.string(),
})
