import { z } from "zod"

export const startAgentSchema = z.object({
  id: z.string(),
  proxyLocation: z
    .object({
      country: z.string(),
      state: z.string().optional(),
      city: z.string().optional(),
      zip: z.string().optional(),
    })
    .optional(),
})

export const stopAgentSchema = z.object({
  id: z.string(),
})

export const restartAgentSchema = z.object({
  id: z.string(),
})

export const validateCredentialsSchema = z.object({
  client: z.literal("twitter"),
  username: z.string(),
  password: z.string(),
  email: z.string(),
  cookieData: z.any().optional(),
})

export const getAgentStatusSchema = z.object({
  agentIds: z.array(z.string()).optional(),
})

export const createPostSchema = z.object({
  agentId: z.string(),
  text: z.string(),
  imageIds: z.array(z.string()).optional(),
  videoIds: z.array(z.string()).optional(),
  generateVariations: z.boolean().optional(),
  actionId: z.string().optional(),
  subreddit: z.string().optional(),
  generateAIImages: z.boolean().optional(),
  aiImageCount: z.number().optional(),
  aiImageModel: z.string().optional(),
  customImagePrompt: z.string().optional(),
  knowledgeGroundingEnabled: z.boolean().optional(),
  knowledgeGroundingMode: z.string().optional(),
  ephemeralContext: z.string().optional(),
  urlContext: z.string().optional(),
})

export const generateReplyVariationsSchema = z.object({
  agentId: z.string(),
  actionId: z.string(),
  existingContent: z.string(),
})

export const generateQuoteVariationsSchema = z.object({
  agentId: z.string(),
  actionId: z.string(),
  existingContent: z.string(),
})

export const generateDMVariationsSchema = z.object({
  agentId: z.string(),
  actionId: z.string(),
  existingContent: z.string(),
})
