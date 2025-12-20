import { z } from "zod"

export const generateImageSummarySchema = z.object({
  uploadedImages: z.array(z.string()).min(1, "At least one image ID is required"),
})

export const generateDocumentSummarySchema = z.object({
  uploadedDocuments: z.array(z.string()).min(1, "At least one document ID is required"),
})

export const generateVideoSummarySchema = z.object({
  uploadedVideos: z.array(z.string()).min(1, "At least one video ID is required"),
})

export const generateImageSchema = z.object({
  agentId: z.string(),
  prompt: z.string().max(500, "Prompt must be 500 characters or less"),
  styleTemplate: z
    .enum(["corporate", "lifestyle", "product", "abstract"])
    .optional()
    .default("corporate"),
  variantCount: z.number().min(1).max(3).optional().default(1),
  sourceImageId: z.string().optional(),
  model: z
    .enum(["dall-e-3", "gpt-image-1", "flux-pro", "flux-dev", "flux-schnell"])
    .optional()
    .default("dall-e-3"),
})
