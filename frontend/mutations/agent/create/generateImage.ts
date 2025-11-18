"use server"

import { GENERATE_IMAGE_URL } from "@/constants/api"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { uploadedFileSchema } from "@/schemas/create/upload-schema"
import logger from "@squib/logger"
import z from "zod"

type StyleTemplate = "corporate" | "lifestyle" | "product" | "abstract"

interface GenerateImageParams {
  agentId: string
  prompt: string
  styleTemplate?: StyleTemplate
  variantCount?: 1 | 2 | 3
  sourceImageId?: string // For img2img modifications (future feature)
}

interface GenerateImageResponse {
  success: boolean
  images: Array<z.infer<typeof uploadedFileSchema>>
  error?: string
}

export async function generateImage(params: GenerateImageParams) {
  const { agentId, prompt, styleTemplate = "corporate", variantCount = 1, sourceImageId } = params

  try {
    // Validate inputs
    if (!agentId || !prompt) {
      return {
        data: null,
        error: "Missing required parameters",
      }
    }

    if (prompt.length > 500) {
      return {
        data: null,
        error: "Prompt must be 500 characters or less",
      }
    }

    // Call the Go API endpoint
    const response = await fetchWithAuthServer(GENERATE_IMAGE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        agentId,
        prompt,
        styleTemplate,
        variantCount,
        sourceImageId,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      return {
        data: null,
        error: errorData.error || `Failed to generate images (${response.status})`,
      }
    }

    const data: GenerateImageResponse = await response.json()

    if (!data.success || !data.images) {
      return {
        data: null,
        error: data.error || "Failed to generate images",
      }
    }

    // Validate the response data
    const validatedImages = data.images.map((img) => {
      const result = uploadedFileSchema.safeParse(img)
      if (!result.success) {
        throw new Error("Invalid image data received from server")
      }
      return result.data
    })

    return {
      data: {
        images: validatedImages,
        success: true,
      },
      error: null,
    }
  } catch (error) {
    logger.error("Error generating images", { 
      error: error instanceof Error ? error.message : String(error),
      agentId,
      prompt: prompt.substring(0, 100)
    })
    return {
      data: null,
      error: error instanceof Error ? error.message : "An unexpected error occurred",
    }
  }
}