import { z } from "zod"

const behaviorEnum = z.enum(["auto", "approval", "disabled"])

export const agentSettingsSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
})

export const twitterAgentBehaviorSchema = z.object({
  postBehavior: behaviorEnum,
  maxPostsPerWeek: z.number().min(1).max(126),

  replyBehavior: behaviorEnum,
  maxRepliesPerWeek: z.number().min(1).max(126),

  repostBehavior: behaviorEnum,
  maxRepostsPerWeek: z.number().min(1).max(126),

  likeBehavior: behaviorEnum,
  maxLikesPerWeek: z.number().min(1).max(126),

  quoteBehavior: behaviorEnum,
  maxQuotesPerWeek: z.number().min(1).max(126),

  canPostImages: z.boolean().default(true),
})

const linkedinPostBehaviorEnum = z.enum(["auto", "approval", "disabled", "draft"])

export const linkedinAgentBehaviorSchema = z.object({
  postBehavior: linkedinPostBehaviorEnum,
  maxPostsPerWeek: z.number().min(1).max(7),
})
