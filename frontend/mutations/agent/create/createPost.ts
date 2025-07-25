"use server"

import { AGENT_GENERATE_IMAGE_SUMMARY_URL, CREATE_POST_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { createOneOffPostSchema, uploadedFileSchema } from "@/schemas/create/upload-schema"
import z from "zod"

export async function createPost(data: z.infer<typeof createOneOffPostSchema>, agentId: string) {
  const validatedData = await createOneOffPostSchema.safeParseAsync(data)
  if (!validatedData.success) {
    console.error("Validation error:", validatedData.error)
    return {
      data: null,
      error: validatedData.error,
    }
  }
  
  // Additional server-side validation to ensure text is not empty
  if (!validatedData.data.text.trim()) {
    console.error("Attempted to create post with empty text")
    return {
      data: null,
      error: "Post instructions cannot be empty",
    }
  }
  const images = validatedData.data.images.filter((image) => !(image instanceof File)) as z.infer<
    typeof uploadedFileSchema
  >[]
  if (images.length !== validatedData.data.images.length) {
    console.error("Invalid images provided:", validatedData.data.images)
    return {
      data: null,
      error: "Invalid images provided",
    }
  }

  const { data: userData, error: userError } = await getUserInfo({ withAgents: true })
  if (userError || !userData) {
    console.error("Error fetching user info:", userError)
    return {
      data: null,
      error: "User not found",
    }
  }

  const foundAgent = userData.agents.find((agent) => agent.id === agentId)
  if (!foundAgent) {
    console.error("[createPost] Agent not found:", agentId)
    return {
      data: null,
      error: "Agent not found",
    }
  }

  console.log("Starting post creation for agent:", foundAgent.name)

  startPostCreationJob(
    agentId,
    userData.id,
    validatedData.data.text,
    images.map((image) => image.id),
  )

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
) => {
  console.log("Starting post creation job for agent:", agentId)
  if (uploadedImageIds.length !== 0) {
    const res = await fetchWithAuthServer(AGENT_GENERATE_IMAGE_SUMMARY_URL, {
      method: "POST",
      body: JSON.stringify({
        userId: userId,
        uploadedImages: uploadedImageIds,
      }),
    })
    if (!res.ok) {
      console.error("Error generating image summaries: ", await res.text())
      // TODO: add a user log to show this error
    }
    console.log("summaries generated")
  }

  console.log("telling sigma to create post")

  // now that summaries are generated, we tell sigma to start creating the post
  const res = await fetchWithAuthServer(CREATE_POST_URL, {
    method: "POST",
    body: JSON.stringify({
      agentId: agentId,
      text: text,
      imageIds: uploadedImageIds,
    }),
  })

  if (!res.ok) {
    console.error("Error creating post: ", await res.text())
    // TODO: add a user log to show this error
  }
  console.log("post creation job started")
}
