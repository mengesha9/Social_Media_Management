import { z } from "zod"

import { CLIENTS, MODEL_PROVIDERS } from "@/constants/build"

const messageExampleSchema = z.object({
  user: z.string().min(1),
  content: z.object({
    text: z.string().min(1),
  }),
})

export const partialAgentBuildSchema = z.object({
  name: z.string(),
  clients: z.array(z.enum(CLIENTS)),
  modelProvider: z.enum(MODEL_PROVIDERS),
  // for auth
  email: z.string().email(),
  username: z.string(),
  password: z.string(),
  linkedin: z.string().nullable(),
  website: z.string().nullable(),

  // for character

  adjectives: z.array(z.string()),
  bio: z.array(z.string()),
  knowledge: z.array(z.string()),
  lore: z.array(z.string()),
  generalStyle: z.array(z.string()),
  chatStyle: z.array(z.string()),
  postStyle: z.array(z.string()),
  topics: z.array(z.string()),
  postExamples: z.array(z.string()),
  messageExamples: z.array(messageExampleSchema),
})

export const fullAgentBuildSchema = z.object({
  name: z.string().min(1),
  clients: z.array(z.enum(CLIENTS)).min(1),
  modelProvider: z.enum(MODEL_PROVIDERS),
  // for auth
  email: z.string().email(),
  username: z.string().min(1),
  password: z.string().min(1),
  linkedin: z.string().min(1).nullable(),
  website: z.string().min(1).nullable(),

  // for character

  adjectives: z.array(z.string()).min(1),
  bio: z.array(z.string()).min(1),
  knowledge: z.array(z.string()).min(1),
  lore: z.array(z.string()).min(1),
  generalStyle: z.array(z.string()).min(1),
  chatStyle: z.array(z.string()).min(1),
  postStyle: z.array(z.string()).min(1),
  topics: z.array(z.string()).min(1),
  postExamples: z.array(z.string()).min(1),
  messageExamples: z.array(messageExampleSchema).min(1),
})

export const buildStep1Schema = z.object({
  username: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(1),
  shouldScrape: z.boolean(),
})
