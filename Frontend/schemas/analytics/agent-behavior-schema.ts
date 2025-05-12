import { z } from "zod"

export const agentSettingsSchema = z.object({
  requiresLikeApproval: z.boolean(),
  requiresPostApproval: z.boolean(),
  requiresRepostApproval: z.boolean(),
  requiresReplyApproval: z.boolean(),
  likeFrequency: z
    .object({
      min: z.number().min(1).max(100),
      max: z.number().min(1).max(100),
    })
    .refine((data) => data.min < data.max, {
      message: "Minimum must be less than maximum",
    }),

  postFrequency: z
    .object({
      min: z.number().min(1).max(100),
      max: z.number().min(1).max(100),
    })
    .refine((data) => data.min < data.max, {
      message: "Minimum must be less than maximum",
    }),

  repostFrequency: z
    .object({
      min: z.number().min(1).max(100),
      max: z.number().min(1).max(100),
    })
    .refine((data) => data.min < data.max, {
      message: "Minimum must be less than maximum",
    }),
  replyFrequency: z
    .object({
      min: z.number().min(1).max(100),
      max: z.number().min(1).max(100),
    })
    .refine((data) => data.min < data.max, {
      message: "Minimum must be less than maximum",
    }),
})
