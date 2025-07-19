import { z } from "zod"

export const socialSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  email: z.string().email(),
})

export const behaviorSliders = z.object({
  formality: z.number().min(0).max(100), // 0 = very casual, 100 = very formal
  creativity: z.number().min(0).max(100), // 0 = very literal, 100 = very creative
  educative: z.number().min(0).max(100), // 0 = not educative, 100 = very educative
  conversational: z.number().min(0).max(100), // 0 = standalone thoughts, 100 = very conversational
  friendly: z.number().min(0).max(100), // 0 = neutral, 100 = very friendly
  humorous: z.number().min(0).max(100), // 0 = serious, 100 = very humorous
})

export const productDetails = z.object({
  productExplanation: z.string().optional(),
  agentFocus: z.string().min(1, "Agent focus is required"),
})

export const competitorAnalysis = z.object({
  competitor: z.string().optional(),
  contactList: z.string().optional(),
})

export const inspirationSchema = z.object({
  inspirationWebsites: z.array(z.string()).optional(),
  inspirationAccounts: z.array(z.string()).optional(),
  inspirationFiles: z
    .union([
      z.array(z.string()),
      z.array(
        z.object({
          name: z.string(),
          path: z.string(),
          size: z.number(),
        }),
      ),
      z.array(z.instanceof(File)),
    ])
    .optional(),
})
