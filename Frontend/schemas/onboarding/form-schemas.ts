import { z } from "zod"

export const socialSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  email: z.string().email(),
})

export const brandPurpose = z.object({
  name: z.string(),
  website: z.string().url().optional(),
  brandType: z.string(),
  brandVoice: z.string(),
})

export const contentDirection = z.object({
  vertical: z.string(),
  postLength: z.string(),
  perspective: z.string(),
})

export const audienceFunnel = z.object({
  targetAudience: z.string(),
  conversionFunnel: z.string(),
  productDescription: z.string(),
  audienceInformation: z.string(),
  pitchDirections: z.string(),
})

export const productDetails = z.object({
  productExplanation: z.string(),
  agentFocus: z.string(),
})

export const competitorAnalysis = z.object({
  competitor: z.string(),
  contactList: z.string(),
})

export const inspirationSchema = z.object({
  inspirationWebsites: z.array(z.string()).min(1),
  inspirationAccounts: z.array(z.string()).min(1),
  inspirationFiles: z.array(z.string()),
})
