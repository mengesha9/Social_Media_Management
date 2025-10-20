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
  
  // Community engagement settings (Pro feature)
  communityLikeEnabled: z.boolean().default(false).optional(),
  communityEngagementRate: z.number().min(0.1).max(0.5).default(0.3).optional(),
  communityDelayMinMinutes: z.number().min(1).max(30).default(1).optional(),
  communityDelayMaxMinutes: z.number().min(2).max(60).default(10).optional(),
})

const linkedinPostBehaviorEnum = z.enum(["auto", "approval", "disabled", "draft"])

export const linkedinAgentBehaviorSchema = z.object({
  postBehavior: linkedinPostBehaviorEnum,
  maxPostsPerWeek: z.number().min(1).max(7),

  replyBehavior: behaviorEnum,
  maxRepliesPerWeek: z.number().min(1).max(21),

  reactionBehavior: behaviorEnum,
  maxReactionsPerWeek: z.number().min(1).max(70),
  
  // Community engagement settings (Pro feature)
  communityLikeEnabled: z.boolean().default(false).optional(),
  communityEngagementRate: z.number().min(0.1).max(0.5).default(0.3).optional(),
  communityDelayMinMinutes: z.number().min(2).max(30).default(2).optional(),
  communityDelayMaxMinutes: z.number().min(5).max(60).default(15).optional(),
})

export const redditAgentBehaviorSchema = z.object({
  postBehavior: behaviorEnum,
  maxPostsPerDay: z.number().min(1).max(3),
  maxPostsPerWeek: z.number().min(1).max(21),
  
  commentBehavior: behaviorEnum,
  maxCommentsPerDay: z.number().min(1).max(5),
  maxCommentsPerWeek: z.number().min(1).max(35),
  
  upvoteBehavior: behaviorEnum,
  maxUpvotesPerDay: z.number().min(1).max(10),
  maxUpvotesPerWeek: z.number().min(1).max(70),
  
  // Community engagement settings (Pro feature)
  communityUpvoteEnabled: z.boolean().default(false).optional(),
  communityEngagementRate: z.number().min(0.1).max(0.5).default(0.3).optional(),
  communityDelayMinMinutes: z.number().min(1).max(30).default(2).optional(),
  communityDelayMaxMinutes: z.number().min(2).max(60).default(15).optional(),
})
