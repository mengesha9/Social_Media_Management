import { z } from "zod"

import { MODEL_PROVIDERS } from "@/constants/build"

const messageExampleSchema = z.object({
  user: z.string().min(1),
  content: z.object({
    text: z.string().min(1),
  }),
})

export const evaluationSchema = z.object({
  name: z.string().min(1),
  bio: z.array(z.string()).min(1),
  adjectives: z.array(z.string()).min(1),
  systemPrompt: z.string().min(1),
  postExamples: z.array(z.string()).min(1),
  messageExamples: z.array(messageExampleSchema).min(1),
  knowledge: z.array(z.string()).min(1),
  lore: z.array(z.string()).min(1),
  topics: z.array(z.string()).min(1),
  generalStyle: z.array(z.string()).min(1),
  chatStyle: z.array(z.string()).min(1),
  postStyle: z.array(z.string()).min(1),
  modelProvider: z.enum(MODEL_PROVIDERS).default("openai"),
})

export const fullAgentBuildSchema = z.object({
  // Step 1
  username: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(1),

  // Step 2
  twitterAccounts: z.string().optional(),
  websites: z.string().optional(),

  // Step 3
  name: z.string().min(1),
  bio: z.array(z.string()).min(1),
  adjectives: z.array(z.string()).min(1),
  systemPrompt: z.string().min(1),
  postExamples: z.array(z.string()).min(1),
  messageExamples: z.array(messageExampleSchema).min(1),

  // Step 4
  knowledge: z.array(z.string()).min(1),
  lore: z.array(z.string()).min(1),
  topics: z.array(z.string()).min(1),
  generalStyle: z.array(z.string()).min(1),
  chatStyle: z.array(z.string()).min(1),
  postStyle: z.array(z.string()).min(1),

  // Step 5
  modelProvider: z.enum(MODEL_PROVIDERS).default("openai"),
  postRate: z.object({
    min: z.number().min(1),
    max: z.number().min(1),
  }),
})

export const socialSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  email: z.string().email(),
  scrape: z.boolean(),
})

export const inspirationSchema = z.object({
  twitterAccounts: z.string().min(1),
  websites: z.string().optional(),
})

export const profileSchema = z.object({
  name: z.string().min(1),
  bio: z.array(z.string()).min(1),
  systemPrompt: z.string().min(1),
  adjectives: z.array(z.string()).min(1),
  postExamples: z.array(z.string()).min(1),
  messageExamples: z.array(messageExampleSchema).min(1),
})

export const voiceSchema = z.object({
  knowledge: z.array(z.string()).min(1),
  lore: z.array(z.string()).min(1),
  topics: z.array(z.string()).min(1),
  generalStyle: z.array(z.string()).min(1),
  chatStyle: z.array(z.string()).min(1),
  postStyle: z.array(z.string()).min(1),
  terms: z.boolean().refine((val) => val === true, {
    message: "You must accept the terms of service to continue",
  }),
})

export const settingsSchema = z.object({
  postRate: z.object({
    min: z.number().min(1),
    max: z.number().min(1),
  }),
})
