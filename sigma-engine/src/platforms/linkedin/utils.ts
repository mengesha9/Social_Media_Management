import { logger } from "../../utils/logger"
import { PlatformPost } from "../PlatformClient"

export async function sendLinkedInTextPost(
  content: string,
  personSub: string,
  token: string
) {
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
    const response = await fetch(
      `https://api.linkedin.com/v2/ugcPosts/${postId}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "X-Restli-Protocol-Version": "2.0.0",
        },
        body: JSON.stringify(updatePayload),
      }
    )

    if (!response.ok) {
      const errorBody = await response.text()
      logger.error(`LinkedIn API error ${response.status}: ${errorBody}`)

      // If the post doesn't exist or we don't have permission, return false
      if (response.status === 404 || response.status === 403) {
        logger.warn(
          `LinkedIn post not found or no permission to modify: ${postId}`
        )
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
