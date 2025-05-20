import { z } from "zod"

export const promptSchema = z.object({
  prompt: z.string().min(1),
})

export const scrapeSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  email: z.string().email(),
})

export const applySchema = z.object({
  email: z.string().email(),
})
