import { z } from "zod"

export const feedbackPostSchema = z.object({
  id: z.string(),
  type: z.literal("post"),
  post: z.string(),
  thought: z.string(),
  selectedAdjective: z.string(),
  topic: z.string(),
  isRejected: z.boolean().nullable(),
  feedback: z.string().min(1).max(1000).nullable(),
})

export const feedbackReplySchema = z.object({
  id: z.string(),
  type: z.literal("reply"),
  post: z.string(),
  replyingTo: z.string(),
  thought: z.string(),
  selectedAdjective: z.string(),
  topic: z.string(),
  isRejected: z.boolean().nullable(),
  feedback: z.string().min(1).max(1000).nullable(),
})

export const fullFeedbackSchema = z.array(
  z.union([feedbackPostSchema, feedbackReplySchema])
)
