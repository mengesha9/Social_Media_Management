"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createServerTRPCClient } from "@/lib/trpc/server"
import { createOneOffPostSchema, uploadedFileSchema } from "@/schemas/create/upload-schema"
import { checkAgentAccess } from "@/utils/checkAgentAccess"
import { agentsTable, bucketToUsersTable, db, eq, InferSelectModel } from "@squib/db"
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
  urlContext?: string,
  videoIds: string[] = [],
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

  const { data: userData, error: userError } = await getUserInfo({
    withAgents: true,
    withAgencyRole: true,
  })
  if (userError || !userData) {
    return {
      data: null,
      error: "User not found",
    }
  }

  const { hasAccess, error: accessError } = await checkAgentAccess(agentId, userData.id, "write")
  if (!hasAccess) {
    return {
      data: null,
      error: accessError || "Access denied",
    }
  }

  const foundAgent = userData.agents.find(
    (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
  )
  if (!foundAgent) {
    return {
      data: null,
      error: "Agent not found",
    }
  }

  // Agency permission validation for agents in agency buckets
  if (foundAgent.agencyBucketId) {
    const userRole = userData.agencyRole?.role

    // Check if user has any agency role
    if (!userRole) {
      return {
        data: null,
        error: "You do not have permission to create posts for this agent",
      }
    }

    // Viewers cannot create posts
    if (userRole === "viewer") {
      return {
        data: null,
        error: "Viewers cannot create posts",
      }
    }

    // Owners can create posts in any bucket in their organization
    // Admins and members must be in the bucket the agent belongs to
    if (userRole !== "owner") {
      // Check if user is a member of the bucket
      const bucketMembership = await db.query.bucketToUsersTable.findFirst({
        where: eq(bucketToUsersTable.userId, userData.id),
      })

      const isUserInBucket =
        bucketMembership && bucketMembership.bucketId === foundAgent.agencyBucketId

      if (!isUserInBucket) {
        return {
          data: null,
          error: "You must be a member of this bucket to create posts for this agent",
        }
      }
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
    urlContext,
    videoIds, // Pass video IDs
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
  urlContext?: string,
  videoIds: string[] = [],
): Promise<{ success: true } | { success: false; error?: string }> => {
  if (process.env.NODE_ENV === "development") {
    // eslint-disable-next-line no-console
    console.info("[createPost] startPostCreationJob payload", {
      knowledgeGroundingEnabled,
      knowledgeGroundingMode,
      hasEphemeralContext: !!ephemeralContext,
      ephemeralContextPreview: ephemeralContext ? ephemeralContext.substring(0, 50) : "none",
      hasUrlContext: !!urlContext,
      urlContextPreview: urlContext ? urlContext.substring(0, 50) : "none",
    })
  }

  if (uploadedImageIds.length !== 0 && analyzeImages) {
    try {
      const trpc = await createServerTRPCClient()
      await trpc.delta.generateImageSummary.mutate({
        uploadedImages: uploadedImageIds,
      })
    } catch (error) {
      // TODO: add a user log to show this error
    }
  }

  // now that summaries are generated (if requested), we tell sigma to start creating the post
  try {
    const trpc = await createServerTRPCClient()

    await trpc.sigma.createPost.mutate({
      agentId: agentId,
      text: text,
      imageIds: uploadedImageIds,
      videoIds: videoIds, // Pass video IDs
      generateVariations: generateVariations,
      subreddit: subreddit,
      generateAIImages: generateAIImages,
      aiImageCount: aiImageCount,
      aiImageModel: aiImageModel,
      customImagePrompt: customImagePrompt,
      knowledgeGroundingEnabled,
      knowledgeGroundingMode,
      ephemeralContext:
        ephemeralContext && ephemeralContext.trim() ? ephemeralContext.trim() : undefined,
      urlContext: urlContext && urlContext.trim() ? urlContext.trim() : undefined,
    })

    return { success: true }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Failed to create post"
    return {
      success: false,
      error: errorMessage,
    }
  }
}
