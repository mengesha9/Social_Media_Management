import { z } from "zod"

export const socialSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  email: z.string().email(),
})

export const brandPurpose = z.object({
  name: z.string(),
  website: z
    .string()
    .optional()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Invalid URL format",
    }),
  brandType: z.string().optional(),
  brandVoice: z.string().optional(),
})

export const contentDirection = z.object({
  vertical: z.string().optional(),
  postLength: z.string().optional(),
  perspective: z.string().optional(),
})

export const audienceFunnel = z.object({
  targetAudience: z.string().optional(),
  conversionFunnel: z.string().optional(),
  productDescription: z.string().optional(),
  audienceInformation: z.string().optional(),
  pitchDirections: z.string().optional(),
})

export const productDetails = z.object({
  productExplanation: z.string().optional(),
  agentFocus: z.string().optional(),
})

export const competitorAnalysis = z.object({
  competitor: z.string().optional(),
  contactList: z.string().optional(),
})

export const inspirationSchema = z.object({
  inspirationWebsites: z.array(z.string()).optional(),
  inspirationAccounts: z.array(z.string()).optional(),
  inspirationFiles: z.array(z.string()).optional(),
})
