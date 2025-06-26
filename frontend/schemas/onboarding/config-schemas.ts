import { z } from "zod"

const behaviorEnum = z.enum(["auto", "approval", "disabled", ""])

export const configLocalStorageSchema = z.object({
  username: z.string().max(28, "Username is too long for X"),
  password: z.string().max(150, "Password is too long"),
  email: z.union([
    z.literal(""),
    z
      .string()
      .email()
      .min(1, "Email is required")
      .max(150, "Email is too long"),
  ]),

  QUOTE_BEHAVIOR: behaviorEnum,
  POST_BEHAVIOR: behaviorEnum,
  LIKE_BEHAVIOR: behaviorEnum,
  REPOST_BEHAVIOR: behaviorEnum,
  REPLY_BEHAVIOR: behaviorEnum,

  MAX_QUOTES_PER_DAY: z.number().min(1).max(48).optional(),
  MAX_LIKES_PER_DAY: z.number().min(1).max(48).optional(),
  MAX_REPOSTS_PER_DAY: z.number().min(1).max(48).optional(),
  MAX_REPLIES_PER_DAY: z.number().min(1).max(48).optional(),
  MAX_POSTS_PER_DAY: z.number().min(1).max(48).optional(),
})

export const configLoginSchema = z.object({
  username: z
    .string()
    .min(1, "Username is required")
    .max(28, "Username is too long for X"),
  password: z
    .string()
    .min(8, "Password is too short")
    .max(150, "Password is too long"),
  email: z
    .string()
    .email()
    .min(1, "Email is required")
    .max(150, "Email is too long"),
})

export const configBehaviorSchema = z.object({
  QUOTE_BEHAVIOR: behaviorEnum.refine((val) => val !== "", {
    message: "Quote behavior is required",
  }),
  POST_BEHAVIOR: behaviorEnum.refine((val) => val !== "", {
    message: "Post behavior is required",
  }),
  LIKE_BEHAVIOR: behaviorEnum.refine((val) => val !== "", {
    message: "Like behavior is required",
  }),
  REPOST_BEHAVIOR: behaviorEnum.refine((val) => val !== "", {
    message: "Repost behavior is required",
  }),
  REPLY_BEHAVIOR: behaviorEnum.refine((val) => val !== "", {
    message: "Reply behavior is required",
  }),

  MAX_QUOTES_PER_DAY: z.number().min(1).max(48),
  MAX_LIKES_PER_DAY: z.number().min(1).max(48),
  MAX_REPOSTS_PER_DAY: z.number().min(1).max(48),
  MAX_REPLIES_PER_DAY: z.number().min(1).max(48),
  MAX_POSTS_PER_DAY: z.number().min(1).max(48),
})

export const fullConfigSchema = configLoginSchema.merge(configBehaviorSchema)
