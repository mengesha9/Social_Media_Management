"use server"

import { AGENT_GENERATE_IMAGE_SUMMARY_URL, CREATE_POST_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { createOneOffPostSchema, uploadedFileSchema } from "@/schemas/create/upload-schema"
import { agentsTable, InferSelectModel } from "@squib/db"
import z from "zod"

export async function createPost(
  data: z.infer<typeof createOneOffPostSchema>, 
  agentId: string, 
  generateVariations: boolean = false, 
  analyzeImages: boolean = false,
  generateAIImages: boolean = false,
  aiImageCount: number = 1,
  aiImageModel: "dall-e-3" | "gpt-image-1" | "flux-pro" | "flux-dev" | "flux-schnell" = "dall-e-3",
  customImagePrompt: string = "",
  knowledgeGroundingEnabled?: boolean,
  knowledgeGroundingMode: "loose" | "strict" = "loose",
  ephemeralContext?: string,
) {
  const validatedData = await createOneOffPostSchema.safeParseAsync(data)
  if (!validatedData.success) {
    return {
      data: null,
      error: validatedData.error,
    }
  }
  
  // Additional server-side validation to ensure text is not empty
  if (!validatedData.data.text.trim()) {
    return {
      data: null,
      error: "Post instructions cannot be empty",
    }
  }
  const images = validatedData.data.images.filter((image) => !(image instanceof File)) as z.infer<
    typeof uploadedFileSchema
  >[]
  if (images.length !== validatedData.data.images.length) {
    return {
      data: null,
      error: "Invalid images provided",
    }
  }

  const { data: userData, error: userError } = await getUserInfo({ withAgents: true })
  if (userError || !userData) {
    return {
      data: null,
      error: "User not found",
    }
  }

  const foundAgent = userData.agents.find((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)
  if (!foundAgent) {
    return {
      data: null,
      error: "Agent not found",
    }
  }

  // For Reddit, strip images and disable analyzeImages
  const isReddit = foundAgent.client === "reddit"

  const jobResult = await startPostCreationJob(
    agentId,
    userData.id,
    validatedData.data.text,
    isReddit ? [] : images.map((image) => image.id),
    generateVariations,
    isReddit ? false : analyzeImages,
    validatedData.data.subreddit,
    isReddit ? false : generateAIImages,
    aiImageCount,
    aiImageModel,
    customImagePrompt,
    knowledgeGroundingEnabled,
    knowledgeGroundingMode,
    ephemeralContext,
  )

  if (!jobResult.success) {
    let errorMessage = jobResult.error || "Failed to create post"
    if (errorMessage.toLowerCase().includes("knowledge grounding (strict) failed")) {
      errorMessage =
        "Strict knowledge base mode couldn’t find any approved snippets. Switch to Flexible mode or disable knowledge grounding, then try again."
    }

    return {
      data: null,
      error: errorMessage,
    }
  }

  return {
    data: true,
    error: null,
  }
}

const startPostCreationJob = async (
  agentId: string,
  userId: string,
  text: string,
  uploadedImageIds: string[],
  generateVariations: boolean = false,
  analyzeImages: boolean = false,
  subreddit?: string,
  generateAIImages: boolean = false,
  aiImageCount: number = 1,
  aiImageModel: "dall-e-3" | "gpt-image-1" | "flux-pro" | "flux-dev" | "flux-schnell" = "dall-e-3",
  customImagePrompt: string = "",
  knowledgeGroundingEnabled?: boolean,
  knowledgeGroundingMode: "loose" | "strict" = "loose",
  ephemeralContext?: string,
): Promise<{ success: true } | { success: false; error?: string }> => {
  if (process.env.NODE_ENV === "development") {
    // eslint-disable-next-line no-console
    console.info("[createPost] startPostCreationJob payload", {
      knowledgeGroundingEnabled,
      knowledgeGroundingMode,
      hasEphemeralContext: !!ephemeralContext,
      ephemeralContextPreview: ephemeralContext ? ephemeralContext.substring(0, 50) : "none",
    })
  }

  if (uploadedImageIds.length !== 0 && analyzeImages) {
    const res = await fetchWithAuthServer(AGENT_GENERATE_IMAGE_SUMMARY_URL, {
      method: "POST",
      body: JSON.stringify({
        userId: userId,
        uploadedImages: uploadedImageIds,
      }),
    })
    if (!res.ok) {
      // TODO: add a user log to show this error
    }
  }

  // now that summaries are generated (if requested), we tell sigma to start creating the post
  try {
  const res = await fetchWithAuthServer(CREATE_POST_URL, {
    method: "POST",
    body: JSON.stringify({
      agentId: agentId,
      text: text,
      imageIds: uploadedImageIds,
      generateVariations: generateVariations,
      analyzeImages: analyzeImages,
      subreddit: subreddit,
      generateAIImages: generateAIImages,
      aiImageCount: aiImageCount,
      aiImageModel: aiImageModel,
      customImagePrompt: customImagePrompt,
      knowledgeGroundingEnabled,
      knowledgeGroundingMode,
        ephemeralContext: ephemeralContext && ephemeralContext.trim() ? ephemeralContext.trim() : undefined,
    }),
  })

  if (!res.ok) {
      let errorMessage: string | undefined
      try {
        const responseJson = await res.json()
        errorMessage = responseJson?.message || responseJson?.error
      } catch (jsonError) {
        errorMessage = await res.text()
      }

      return {
        success: false,
        error: errorMessage || "Failed to create post",
      }
    }

    return { success: true }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Failed to create post"
    return {
      success: false,
      error: errorMessage,
    }
  }
}
