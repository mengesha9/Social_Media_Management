import { z } from "zod"

import { MODEL_PROVIDERS } from "@/constants/build"

const messageExampleSchema = z.object({
  user: z.string().min(1),
  content: z.object({
    text: z.string().min(1),
  }),
})

export const fullAgentBuildSchema = z.object({
  // Step 1
  username: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(1),
  shouldScrape: z.boolean(),

  // Step 2
  linkedin: z.string().min(1),
  website: z.string().min(1),

  // Step 3
  name: z.string().min(1),
  bio: z.array(z.string()).min(1),
  adjectives: z.array(z.string()).min(1),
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

export const buildStep1Schema = z.object({
  username: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(1),
  shouldScrape: z.boolean(),
})

export const buildStep2Schema = z.object({
  linkedin: z.string().min(1),
  website: z.string().min(1),
})

export const buildStep3Schema = z.object({
  name: z.string().min(1),
  bio: z.array(z.string()).min(1),
  adjectives: z.array(z.string()).min(1),
  postExamples: z.array(z.string()).min(1),
  messageExamples: z.array(messageExampleSchema).min(1),
})

export const buildStep4Schema = z.object({
  knowledge: z.array(z.string()).min(1),
  lore: z.array(z.string()).min(1),
  topics: z.array(z.string()).min(1),
  generalStyle: z.array(z.string()).min(1),
  chatStyle: z.array(z.string()).min(1),
  postStyle: z.array(z.string()).min(1),
})

export const buildStep5Schema = z.object({
  modelProvider: z.enum(MODEL_PROVIDERS),
  postRate: z.object({
    min: z.number().min(1),
    max: z.number().min(1),
  }),
})
