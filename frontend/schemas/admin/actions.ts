import { z } from "zod"

export const promptSchema = z.object({
  prompt: z.string().min(1),
})

export const scrapeSchema = z.object({
  name: z.string().min(1),
  username: z.string().min(1),
  websites: z.string().optional(),
})

export const applySchema = z.object({
  email: z.string().email(),
})
