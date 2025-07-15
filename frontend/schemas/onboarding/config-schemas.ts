import { z } from "zod"

const behaviorEnum = z.enum(["auto", "approval", "disabled", ""])

export const configLocalStorageSchema = z.object({
  username: z.string().max(28, "Username is too long for X"),
  password: z.string().max(150, "Password is too long"),
  email: z.union([
    z.literal(""),
    z.email("Please enter a valid email").min(1, "Email is required").max(150, "Email is too long"),
  ]),

  quoteBehavior: behaviorEnum,
  postBehavior: behaviorEnum,
  likeBehavior: behaviorEnum,
  repostBehavior: behaviorEnum,
  replyBehavior: behaviorEnum,

  quoteFrequency: z.number().min(1).max(48).optional(),
  likeFrequency: z.number().min(1).max(48).optional(),
  repostFrequency: z.number().min(1).max(48).optional(),
  replyFrequency: z.number().min(1).max(48).optional(),
  postFrequency: z.number().min(1).max(48).optional(),
})

export const configLoginSchema = z.object({
  username: z
    .string()
    .min(1, "Username is required")
    .max(28, "Username is too long for X")
    .refine((val) => !val.includes("@"), {
      message: "Don't include the '@' in your username",
    }),
  password: z.string().min(1, "Password is required").max(150, "Password is too long"),
  email: z
    .email("Please enter a valid email")
    .min(1, "Email is required")
    .max(150, "Email is too long"),
})

export const configBehaviorSchema = z.object({
  quoteBehavior: behaviorEnum.refine((val) => val !== "", {
    message: "Quote behavior is required",
  }),
  postBehavior: behaviorEnum.refine((val) => val !== "", {
    message: "Post behavior is required",
  }),
  likeBehavior: behaviorEnum.refine((val) => val !== "", {
    message: "Like behavior is required",
  }),
  repostBehavior: behaviorEnum.refine((val) => val !== "", {
    message: "Repost behavior is required",
  }),
  replyBehavior: behaviorEnum.refine((val) => val !== "", {
    message: "Reply behavior is required",
  }),

  quoteFrequency: z.number().min(1).max(126),
  likeFrequency: z.number().min(1).max(126),
  repostFrequency: z.number().min(1).max(126),
  replyFrequency: z.number().min(1).max(126),
  postFrequency: z.number().min(1).max(126),
})

export const fullConfigSchema = configLoginSchema.merge(configBehaviorSchema)
