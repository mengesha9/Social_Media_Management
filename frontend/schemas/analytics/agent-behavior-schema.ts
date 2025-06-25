import { z } from "zod"

const behaviorEnum = z.enum(["auto", "approval", "disabled"])

export const agentSettingsSchema = z.object({
  likeBehavior: behaviorEnum,
  postBehavior: behaviorEnum,
  repostBehavior: behaviorEnum,
  replyBehavior: behaviorEnum,
  quoteBehavior: behaviorEnum,
  maxLikeFrequency: z.number().min(1).max(40),
  maxPostFrequency: z.number().min(1).max(40),
  maxRepostFrequency: z.number().min(1).max(40),
  maxReplyFrequency: z.number().min(1).max(40),
  maxQuoteFrequency: z.number().min(1).max(40),
})
