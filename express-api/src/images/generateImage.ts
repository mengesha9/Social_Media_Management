import { agentsTable, db, eq, imageUploadsTable } from "@squib/db"
import logger from "@squib/logger"
import crypto from "crypto"
import { Request, Response } from "express"
import fetch from "node-fetch"
import OpenAI from "openai"
import createSupabaseClient from "../utils/createClient"

// Lazy-load OpenAI client
function getOpenAIClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY environment variable is required")
  }
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  })
}

// Flux API client using Replicate (Hugging Face Inference API alternative)
async function generateFluxImage(
  prompt: string,
  model: "flux-pro" | "flux-dev" | "flux-schnell",
): Promise<string> {
  if (!process.env.REPLICATE_API_KEY) {
    throw new Error("REPLICATE_API_KEY environment variable is required")
  }

  const modelMap: Record<string, { owner: string; name: string }> = {
    "flux-pro": { owner: "black-forest-labs", name: "flux-1.1-pro" },
    "flux-dev": { owner: "black-forest-labs", name: "flux-dev" },
    "flux-schnell": { owner: "black-forest-labs", name: "flux-schnell" },
  }

  const selectedModel = modelMap[model]
  const endpoint = `https://api.replicate.com/v1/models/${selectedModel.owner}/${selectedModel.name}/predictions`

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Token ${process.env.REPLICATE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      input: {
        prompt: prompt,
        aspect_ratio: "1:1",
        output_format: "webp",
        output_quality: 80,
      },
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Flux API error: ${error}`)
  }

  const prediction = await response.json()

  // Poll for completion
  let result = prediction
  while (result.status !== "succeeded" && result.status !== "failed") {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    const pollResponse = await fetch(result.urls.get, {
      headers: {
        Authorization: `Token ${process.env.REPLICATE_API_KEY}`,
      },
    })
    result = await pollResponse.json()
  }

  if (result.status === "failed") {
    throw new Error(`Flux generation failed: ${result.error}`)
  }

  // Log the full response for debugging
  console.log("[Flux Debug] Full result:", JSON.stringify(result, null, 2))
  console.log("[Flux Debug] Output type:", typeof result.output)
  console.log("[Flux Debug] Is array:", Array.isArray(result.output))

  // Flux output can be either a string URL or an array of URLs
  const imageUrl = Array.isArray(result.output) ? result.output[0] : result.output

  if (!imageUrl || typeof imageUrl !== "string") {
    throw new Error(`Invalid Flux output format: ${JSON.stringify(result.output)}`)
  }

  console.log("[Flux Debug] Final image URL:", imageUrl)
  return imageUrl
}

interface GenerateImageRequest {
  userId: string
  agentId: string
  prompt: string
  styleTemplate?: "corporate" | "lifestyle" | "product" | "abstract"
  variantCount?: number
  sourceImageId?: string
  model?: "dall-e-3" | "gpt-image-1" | "flux-pro" | "flux-dev" | "flux-schnell"
}

// Style template configurations
const stylePromptEnhancements = {
  corporate: "professional, clean, minimal, modern, corporate aesthetic",
  lifestyle: "natural lighting, lifestyle photography, candid, authentic, people-focused",
  product: "product photography, clean background, studio lighting, commercial",
  abstract: "abstract art, conceptual, artistic, creative, modern art style",
}

interface GenerateImageResult {
  success: boolean
  images?: Array<{
    id: string
    name: string
    path: string
    size: number
    signedUrl: string
  }>
  message?: string
  error?: string
}

export async function generateImageCore(
  params: GenerateImageRequest,
): Promise<GenerateImageResult> {
  const {
    userId,
    agentId,
    prompt,
    styleTemplate = "corporate",
    variantCount = 1,
    sourceImageId,
    model = "dall-e-3",
  } = params

  // Validate request
  if (!userId || !agentId || !prompt) {
    return {
      success: false,
      error: "Missing required fields: userId, agentId, or prompt",
    }
  }

  if (variantCount < 1 || variantCount > 3) {
    return {
      success: false,
      error: "variantCount must be between 1 and 3",
    }
  }

  // Initialize clients
  const openai = getOpenAIClient()
  const supabase = createSupabaseClient()

  // Verify agent ownership
  const agent = await db.query.agentsTable.findFirst({
    where: eq(agentsTable.id, agentId),
  })

  if (!agent) {
    return {
      success: false,
      error: "Agent not found",
    }
  }

  if (agent.userId !== userId) {
    return {
      success: false,
      error: "Unauthorized: Agent does not belong to user",
    }
  }

  logger.info("Generating images", {
    agentId,
    userId,
    prompt,
    styleTemplate,
    variantCount,
  })

  // Enhance prompt with style template
  const styleEnhancement = stylePromptEnhancements[styleTemplate] || ""
  const enhancedPrompt = `${prompt}. ${styleEnhancement}`

  // Generate images using OpenAI
  // Using DALL-E 3 for high-quality generation
  const generatedImages: Array<{
    id: string
    name: string
    path: string
    size: number
    signedUrl: string
  }> = []

  for (let i = 0; i < variantCount; i++) {
    try {
      logger.info(`Generating variant ${i + 1}/${variantCount} with model: ${model}`)

      let uint8Array: Uint8Array

      // Check if using Flux models
      if (model === "flux-pro" || model === "flux-dev" || model === "flux-schnell") {
        // Use Flux API
        const imageUrl = await generateFluxImage(enhancedPrompt, model)

        if (!imageUrl) {
          logger.error(`Failed to generate Flux variant ${i + 1}`)
          continue
        }

        logger.info(`Flux image generated, downloading from: ${imageUrl}`)

        const imageResponse = await fetch(imageUrl)
        if (!imageResponse.ok) {
          logger.error(`Failed to download Flux image variant ${i + 1}`)
          continue
        }

        const imageBuffer = await imageResponse.arrayBuffer()
        uint8Array = new Uint8Array(imageBuffer)
      } else {
        // Use OpenAI API
        const response = await openai.images.generate({
          model: model,
          prompt: enhancedPrompt,
          n: 1,
          size: "1024x1024",
          quality: model === "dall-e-3" ? "hd" : "high",
          response_format: model === "dall-e-3" ? "url" : undefined,
        } as any)

        if (!response.data) {
          logger.error("OpenAI response data is undefined")
          continue
        }

        if (model === "dall-e-3") {
          const imageUrl = response.data[0]?.url
          if (!imageUrl) {
            logger.error(`Failed to generate variant ${i + 1}`)
            continue
          }

          const imageResponse = await fetch(imageUrl)
          if (!imageResponse.ok) {
            logger.error(`Failed to download image variant ${i + 1}`)
            continue
          }

          const imageBuffer = await imageResponse.arrayBuffer()
          uint8Array = new Uint8Array(imageBuffer)
        } else {
          const imageBase64 = response.data[0]?.b64_json
          if (!imageBase64) {
            logger.error(`Failed to generate variant ${i + 1}`)
            continue
          }

          const imageBuffer = Buffer.from(imageBase64, "base64")
          uint8Array = new Uint8Array(imageBuffer)
        }
      }

      // Generate unique filename
      const timestamp = Date.now()
      const randomId = crypto.randomBytes(8).toString("hex")
      const fileName = `ai-generated-${timestamp}-${randomId}-v${i + 1}.png`
      const filePath = `${userId}/${fileName}` // Ensure folder matches userId

      // Upload directly to Supabase Storage (service role bypasses RLS)
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("agent-create-files")
        .upload(filePath, uint8Array, {
          contentType: "image/png",
          upsert: false,
        })

      if (uploadError) {
        logger.error("Failed to upload image to storage", { error: uploadError })
        continue
      }

      // Create database record with generation metadata
      const [insertedImage] = await db
        .insert(imageUploadsTable)
        .values({
          agentId: agentId,
          name: fileName,
          path: filePath,
          size: uint8Array.length,
          generation_metadata: {
            type: "ai_generated",
            provider: "openai",
            model: model,
            userPrompt: prompt,
            generatedAt: new Date().toISOString(),
            sourceImageId: sourceImageId || null,
            styleTemplate: styleTemplate,
            variantIndex: i,
          },
          canUse: true,
        })
        .returning({
          id: imageUploadsTable.id,
          name: imageUploadsTable.name,
          path: imageUploadsTable.path,
          size: imageUploadsTable.size,
        })

      if (insertedImage) {
        // Get signed URL for frontend preview
        const { data: signedUrlData } = await supabase.storage
          .from("agent-create-files")
          .createSignedUrl(filePath, 60 * 60) // 1 hour expiry

        generatedImages.push({
          id: insertedImage.id, // Real DB ID!
          name: insertedImage.name,
          path: insertedImage.path,
          size: insertedImage.size,
          signedUrl: signedUrlData?.signedUrl || "",
        })

        logger.info(`Successfully generated and stored variant ${i + 1}`, {
          imageId: insertedImage.id,
        })
      }
    } catch (variantError) {
      logger.error(`Error generating variant ${i + 1}`, { error: variantError })
      continue
    }
  }

  if (generatedImages.length === 0) {
    return {
      success: false,
      error: "Failed to generate any images. Please try again.",
    }
  }

  logger.info("Image generation completed successfully", {
    agentId,
    generatedCount: generatedImages.length,
    requestedCount: variantCount,
  })

  // Return images with real database IDs
  return {
    success: true,
    images: generatedImages,
    message: `Successfully generated and saved ${generatedImages.length} image${generatedImages.length > 1 ? "s" : ""}`,
  }
}

export default async function generateImage(req: Request, res: Response) {
  try {
    const result = await generateImageCore(req.body as GenerateImageRequest)

    if (!result.success) {
      const statusCode = result.error?.includes("not found")
        ? 404
        : result.error?.includes("Unauthorized")
          ? 403
          : result.error?.includes("Missing") || result.error?.includes("must be")
            ? 400
            : 500
      return res.status(statusCode).json(result)
    }

    return res.status(200).json(result)
  } catch (error) {
    logger.error("Error in generateImage", { error })
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Internal server error",
    })
  }
}
