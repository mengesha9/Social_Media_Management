import { z } from "zod"
import { Model } from "../enums"
import { twitterAccountArraySchema } from "../utils/twitter-validation"

export const socialSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
  email: z.string().min(1, "Email is required").email("Invalid email address"),
  scrape: z.boolean(),
})

export const cloningSchema = z.object({
  websites: z.array(z.string().url()).optional(),
  twitterAccount: twitterAccountArraySchema,
})

export const messageExampleSchema = z.object({
  user: z.string().min(1, "User is required"),
  content: z.string().min(1, "Content is required"),
})

export const profileSchema = z.object({
  name: z.string().min(1, "Name is required"),
  bio: z.array(z.string()).min(1, "Biography is required"),
  system: z.string().min(1, "System is required"),
  lore: z.array(z.string()).min(1, "Lore is required"),
  postExamples: z.array(z.string()).min(1, "Post example is required"),
  messageExamples: z
    .array(messageExampleSchema)
    .min(1, "Message example is required"),
})

export const voiceSchema = z.object({
  adjectives: z.array(z.string()).min(1, "Adjectives are required"),
  knowledge: z.array(z.string()).min(1, "Knowledge is required"),
  topics: z.array(z.string()).min(1, "Topics are required"),
  styleAll: z.array(z.string()).min(1, "Style is required"),
  stylePost: z.array(z.string()).min(1, "Style is required"),
  styleChat: z.array(z.string()).min(1, "Style is required"),
  template: z.boolean(),
  terms: z.boolean().refine((data) => data === true, {
    message: "You must agree to the terms and conditions",
  }),
})

export const advancedSchema = z.object({
  model: z.nativeEnum(Model),
  suggestedReplies: z.boolean(),
  postRange: z.object({
    min: z.number().min(1).max(100),
    max: z.number().min(1).max(100),
  }),
})

export const buildSchema = z.object({
  ...socialSchema.shape,
  ...cloningSchema.shape,
  ...profileSchema.shape,
  ...voiceSchema.shape,
  ...advancedSchema.shape,
})

export const evaluationSchema = z.object({
  metadata: z.array(z.string()).min(1),
  feedback: z.string().min(1),
})

export const evaluationResponseSchema = z.object({
  approvedPosts: z.array(
    z.object({
      content: z.string(),
      tone: z.string(),
      purpose: z.string(),
      style: z.string(),
    })
  ),
  rejectedPosts: z.array(
    z.object({
      content: z.string(),
      tone: z.string(),
      purpose: z.string(),
      style: z.string(),
      evaluation: evaluationSchema,
    })
  ),
})
