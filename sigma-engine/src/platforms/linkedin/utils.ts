import logger from "@squib/logger"
import { PlatformPost } from "../PlatformClient"
import { CONFIG } from "../../config"

export async function sendLinkedInTextPost(content: string, personSub: string, token: string) {
  try {
    const urn = `urn:li:person:${personSub}`
    const postPayload = {
      author: urn,
      lifecycleState: "DRAFT",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: {
            text: content,
          },
          shareMediaCategory: "NONE",
        },
      },
      visibility: {
        "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
      },
    }

    const response = await fetch("https://api.linkedin.com/v2/ugcPosts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(postPayload),
    })
    if (!response.ok) {
      const errorBody = await response.text()
      throw new Error(`LinkedIn API error ${response.status}: ${errorBody}`)
    }
    const responseData = await response.json()
    const postId = responseData.id || `linkedin_${Date.now()}`

    const post: PlatformPost = {
      id: postId,
      text: content,
      authorId: urn,
      createdAt: new Date(),
      likes: 0,
      shares: 0,
      replies: 0,
      url: `https://linkedin.com/posts/${personSub}_${postId}`,
      metadata: { platform: "linkedin" },
    }

    logger.info("LinkedIn post created successfully:", post.id)
    return post
  } catch (error) {
    logger.error("Failed to create LinkedIn post:", error)
    throw error
  }
}

export async function draftLinkedInPost(postId: string, token: string) {
  try {
    const updatePayload = {
      lifecycleState: "DRAFT",
    }

    // Update the post to DRAFT state
    const response = await fetch(`https://api.linkedin.com/v2/ugcPosts/${postId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(updatePayload),
    })

    if (!response.ok) {
      const errorBody = await response.text()
      logger.error(`LinkedIn API error ${response.status}: ${errorBody}`)

      // If the post doesn't exist or we don't have permission, return false
      if (response.status === 404 || response.status === 403) {
        logger.warn(`LinkedIn post not found or no permission to modify: ${postId}`)
        return false
      }

      throw new Error(`LinkedIn API error ${response.status}: ${errorBody}`)
    }

    logger.info("LinkedIn post moved to draft state successfully:", postId)
    return true
  } catch (error) {
    logger.error("Failed to move LinkedIn post to draft state:", error)
    return false
  }
}

export async function startGettingLinkedinProfile(profileUrl: string) {
  const authHeader = process.env.BRIGHT_DATA_WEBHOOK_SECRET
  const webhookBaseUrl = process.env.NEXT_PUBLIC_GO_API_URL
  const brightDataBearer = process.env.BRIGHTDATA_BEARER
  if (!brightDataBearer) {
    logger.error("BRIGHTDATA_BEARER not found in env")
    throw new Error("BRIGHTDATA_BEARER not found in env")
  }
  if (!webhookBaseUrl) {
    logger.error("NEXT_PUBLIC_GO_API_URL not found in env")
    throw new Error("NEXT_PUBLIC_GO_API_URL not found in env")
  }
  if (!authHeader) {
    logger.error("BRIGHT_DATA_WEBHOOK_SECRET not found in env")
    throw new Error("BRIGHT_DATA_WEBHOOK_SECRET not found in env")
  }
  const webhookEndpoint = encodeURIComponent(`${webhookBaseUrl}/linkedin/webhook/profile`)
  if (!authHeader) {
    logger.error("BRIGHT_DATA_WEBHOOK_SECRET not found in env")
    throw new Error("BRIGHT_DATA_WEBHOOK_SECRET not found in env")
  }
  const url = `https://api.brightdata.com/datasets/v3/trigger?dataset_id=gd_l1viktl72bvl7bjuj0&endpoint=${webhookEndpoint}&auth_header=${authHeader}&format=json&uncompressed_webhook=true&include_errors=true`
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${brightDataBearer}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      input: [{ url: profileUrl }],
    }),
  })
  if (!response.ok) {
    logger.error("Failed to start getting LinkedIn profile:", response.statusText)
    throw new Error("Failed to start getting LinkedIn profile")
  }
  const responseData = await response.json()
  logger.info("Started getting LinkedIn profile:", responseData)
  return responseData
}

export async function startGettingLinkedinPosts(profileUrl: string[]) {
  const authHeader = process.env.BRIGHT_DATA_WEBHOOK_SECRET
  const webhookBaseUrl = process.env.NEXT_PUBLIC_GO_API_URL
  const brightDataBearer = process.env.BRIGHTDATA_BEARER
  if (!brightDataBearer) {
    logger.error("BRIGHTDATA_BEARER not found in env")
    throw new Error("BRIGHTDATA_BEARER not found in env")
  }
  if (!webhookBaseUrl) {
    logger.error("NEXT_PUBLIC_GO_API_URL not found in env")
    throw new Error("NEXT_PUBLIC_GO_API_URL not found in env")
  }
  if (!authHeader) {
    logger.error("BRIGHT_DATA_WEBHOOK_SECRET not found in env")
    throw new Error("BRIGHT_DATA_WEBHOOK_SECRET not found in env")
  }
  const webhookEndpoint = encodeURIComponent(`${webhookBaseUrl}/linkedin/webhook/timeline`)
  if (!authHeader) {
    logger.error("BRIGHT_DATA_WEBHOOK_SECRET not found in env")
    throw new Error("BRIGHT_DATA_WEBHOOK_SECRET not found in env")
  }
  const url = `https://api.brightdata.com/datasets/v3/trigger?dataset_id=gd_l1viktl72bvl7bjuj0&endpoint=${webhookEndpoint}&auth_header=${authHeader}&format=json&uncompressed_webhook=true&include_errors=true&limit_per_input=${CONFIG.linkedin.maxPostsPerProfile}`
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${brightDataBearer}`,
      "Content-Type": "application/json",
    },
    // TODO: make this support multiple profiles
    body: JSON.stringify({
      input: [{ url: profileUrl[0] }],
    }),
  })
  if (!response.ok) {
    logger.error("Failed to start getting LinkedIn profile:", response.statusText)
    throw new Error("Failed to start getting LinkedIn profile")
  }
  const responseData = await response.json()
  logger.info("Started getting LinkedIn profile:", responseData)
  return responseData
}
