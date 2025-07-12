import { z } from "zod"

const behaviorEnum = z.enum(["auto", "approval", "disabled"])

export const agentSettingsSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
})

export const agentBehaviorSchema = z.object({
  postBehavior: behaviorEnum,
  maxPostsPerDay: z.number().min(1).max(126),

  replyBehavior: behaviorEnum,
  maxRepliesPerDay: z.number().min(1).max(126),

  repostBehavior: behaviorEnum,
  maxRepostsPerDay: z.number().min(1).max(126),

  likeBehavior: behaviorEnum,
  maxLikesPerDay: z.number().min(1).max(126),

  quoteBehavior: behaviorEnum,
  maxQuotesPerDay: z.number().min(1).max(126),
})

export const agentTwitterCredsSchema = z.object({
  username: z.string().min(1, "Username is required").max(100),
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required").max(100),
})
