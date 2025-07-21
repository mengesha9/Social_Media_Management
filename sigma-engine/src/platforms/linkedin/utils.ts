import logger from "@squib/logger"
import { PlatformPost } from "../PlatformClient"
import { CONFIG } from "../../config"
import { LinkedInPostContent } from "@squib/db"

/**
 * Upload an image to LinkedIn using the Images API
 */
export async function uploadImageToLinkedIn(
  imageUrl: string,
  token: string,
  organizationUrn?: string,
): Promise<string> {
  try {
    logger.info(`Starting LinkedIn image upload for: ${imageUrl}`)

    // Step 1: Initialize image upload
    const owner = organizationUrn || "urn:li:person:placeholder" // Will be replaced with actual person URN
    const initializePayload = {
      initializeUploadRequest: {
        owner: owner,
      },
    }

    const initResponse = await fetch(
      "https://api.linkedin.com/rest/images?action=initializeUpload",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "LinkedIn-Version": "202406",
          "X-Restli-Protocol-Version": "2.0.0",
        },
        body: JSON.stringify(initializePayload),
      },
    )

    if (!initResponse.ok) {
      const errorText = await initResponse.text()
      throw new Error(`LinkedIn image initialization failed: ${initResponse.status} - ${errorText}`)
    }

    const initData = await initResponse.json()
    const uploadUrl = initData.value?.uploadUrl
    const imageUrn = initData.value?.image

    if (!uploadUrl || !imageUrn) {
      throw new Error("LinkedIn image initialization response missing upload URL or image URN")
    }

    logger.info(`LinkedIn image URN created: ${imageUrn}`)

    // Step 2: Download image data from Supabase signed URL
    const imageResponse = await fetch(imageUrl)
    if (!imageResponse.ok) {
      throw new Error(`Failed to fetch image from URL: ${imageResponse.status}`)
    }

    const imageBuffer = await imageResponse.arrayBuffer()
    logger.info(`Downloaded image: ${imageBuffer.byteLength} bytes`)

    // Step 3: Upload the image to LinkedIn
    const uploadResponse = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": imageResponse.headers.get("content-type") || "image/jpeg",
      },
      body: imageBuffer,
    })

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text()
      throw new Error(`LinkedIn image upload failed: ${uploadResponse.status} - ${errorText}`)
    }

    logger.info(`Successfully uploaded image to LinkedIn: ${imageUrn}`)
    return imageUrn
  } catch (error) {
    logger.error("Failed to upload image to LinkedIn:", error)
    throw error
  }
}

/**
 * Send a LinkedIn post with images using the Posts API
 */
export async function sendLinkedInPostWithImages(
  content: LinkedInPostContent,
  personSub: string,
  token: string,
): Promise<PlatformPost> {
  try {
    const authorUrn = `urn:li:person:${personSub}`

    let postPayload: any = {
      author: authorUrn,
      commentary: content.text,
      visibility: "PUBLIC",
      distribution: {
        feedDistribution: "MAIN_FEED",
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    }

    // Add media content if images are provided
    if (content.type === "image" && content.url && content.url.length > 0) {
      // Upload images to LinkedIn first
      const imageUrns: string[] = []
      for (const imageUrl of content.url) {
        try {
          const imageUrn = await uploadImageToLinkedIn(imageUrl, token, authorUrn)
          imageUrns.push(imageUrn)
        } catch (error) {
          logger.error(`Failed to upload image ${imageUrl}:`, error)
          // Continue with other images rather than failing completely
        }
      }

      if (imageUrns.length > 0) {
        // For LinkedIn Posts API, we use the first image in single media posts
        // LinkedIn doesn't support multiple images in a single post like Twitter
        postPayload.content = {
          media: {
            id: imageUrns[0], // Use first uploaded image
            altText: `Image shared by ${authorUrn}`,
          },
        }
        logger.info(
          `LinkedIn post will include ${imageUrns.length} image(s), using first: ${imageUrns[0]}`,
        )
      } else {
        logger.warn("No images were successfully uploaded, creating text-only post")
      }
    }

    const response = await fetch("https://api.linkedin.com/rest/posts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "LinkedIn-Version": "202406",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(postPayload),
    })

    if (!response.ok) {
      const errorBody = await response.text()
      throw new Error(`LinkedIn Posts API error ${response.status}: ${errorBody}`)
    }

    // Get the post ID from the response header
    const postId = response.headers.get("x-restli-id") || `linkedin_${Date.now()}`

    const post: PlatformPost = {
      id: postId,
      text: content.text,
      authorId: authorUrn,
      createdAt: new Date(),
      likes: 0,
      shares: 0,
      replies: 0,
      url: `https://linkedin.com/posts/${personSub}_${postId}`,
      metadata: {
        platform: "linkedin",
        contentType: content.type,
        hasImages: content.type === "image" && content.url && content.url.length > 0,
      },
    }

    logger.info("LinkedIn post with images created successfully:", post.id)
    return post
  } catch (error) {
    logger.error("Failed to create LinkedIn post with images:", error)
    throw error
  }
}

export async function sendLinkedInTextPost(
  content: string | LinkedInPostContent,
  personSub: string,
  token: string,
) {
  try {
    const urn = `urn:li:person:${personSub}`

    // Handle both string and LinkedInPostContent inputs for backward compatibility
    let textContent: string
    if (typeof content === "string") {
      textContent = content
    } else {
      textContent = content.text
    }

    const postPayload = {
      author: urn,
      lifecycleState: "DRAFT",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: {
            text: textContent,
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
      text: textContent,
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

/**
 * Triggers LinkedIn profile scraping via BrightData API
 * This function only sends a request to BrightData - actual scraping is handled by BrightData
 * Results are sent to webhook endpoints in index.ts
 */
export async function startGettingLinkedinProfile(
  profileUrl: string,
): Promise<{ success: boolean; snapshotId?: string }> {
  try {
    // Validate required environment variables
    const brightDataBearer = process.env.BRIGHTDATA_BEARER
    const webhookBaseUrl = process.env.NEXT_PUBLIC_GO_API_URL
    const authHeader = process.env.BRIGHT_DATA_WEBHOOK_SECRET

    if (!brightDataBearer) {
      logger.error("BRIGHTDATA_BEARER environment variable not found")
      throw new Error("BRIGHTDATA_BEARER environment variable not found")
    }
    if (!webhookBaseUrl) {
      logger.error("NEXT_PUBLIC_GO_API_URL environment variable not found")
      throw new Error("NEXT_PUBLIC_GO_API_URL environment variable not found")
    }
    if (!authHeader) {
      logger.error("BRIGHT_DATA_WEBHOOK_SECRET environment variable not found")
      throw new Error("BRIGHT_DATA_WEBHOOK_SECRET environment variable not found")
    }

    // Validate profile URL
    if (!profileUrl || !profileUrl.includes("linkedin.com")) {
      logger.error("Invalid LinkedIn profile URL provided:", profileUrl)
      throw new Error("Invalid LinkedIn profile URL")
    }

    const webhookEndpoint = encodeURIComponent(`${webhookBaseUrl}/linkedin/webhook/profile`)
    const url = `https://api.brightdata.com/datasets/v3/trigger?dataset_id=gd_l1viktl72bvl7bjuj0&endpoint=${webhookEndpoint}&auth_header=${authHeader}&format=json&uncompressed_webhook=true&include_errors=true`

    logger.info("Triggering LinkedIn profile scraping via BrightData:", {
      profileUrl,
      webhookEndpoint: `${webhookBaseUrl}/linkedin/webhook/profile`,
    })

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
      const errorBody = await response.text()
      logger.error("BrightData API error for profile scraping:", {
        status: response.status,
        statusText: response.statusText,
        body: errorBody,
        profileUrl,
      })
      throw new Error(`BrightData API error ${response.status}: ${errorBody}`)
    }

    const responseData = await response.json()
    logger.info("LinkedIn profile scraping job started successfully:", {
      profileUrl,
      snapshotId: responseData.snapshot_id,
      responseData,
    })

    return {
      success: true,
      snapshotId: responseData.snapshot_id,
    }
  } catch (error) {
    logger.error("Failed to start LinkedIn profile scraping:", {
      error: error instanceof Error ? error.message : String(error),
      profileUrl,
    })
    throw error
  }
}

/**
 * Triggers LinkedIn posts/timeline scraping via BrightData API
 * This function only sends a request to BrightData - actual scraping is handled by BrightData
 * Results are sent to webhook endpoints in index.ts
 */
export async function startGettingLinkedinPosts(
  profileUrls: string[],
): Promise<{ success: boolean; snapshotId?: string }> {
  try {
    // Validate required environment variables
    const brightDataBearer = process.env.BRIGHTDATA_BEARER
    const webhookBaseUrl = process.env.NEXT_PUBLIC_GO_API_URL
    const authHeader = process.env.BRIGHT_DATA_WEBHOOK_SECRET

    if (!brightDataBearer) {
      logger.error("BRIGHTDATA_BEARER environment variable not found")
      throw new Error("BRIGHTDATA_BEARER environment variable not found")
    }
    if (!webhookBaseUrl) {
      logger.error("NEXT_PUBLIC_GO_API_URL environment variable not found")
      throw new Error("NEXT_PUBLIC_GO_API_URL environment variable not found")
    }
    if (!authHeader) {
      logger.error("BRIGHT_DATA_WEBHOOK_SECRET environment variable not found")
      throw new Error("BRIGHT_DATA_WEBHOOK_SECRET environment variable not found")
    }

    // Validate profile URLs
    if (!profileUrls || !Array.isArray(profileUrls) || profileUrls.length === 0) {
      logger.error("Invalid or empty profile URLs array provided")
      throw new Error("Invalid or empty profile URLs array")
    }

    const validUrls = profileUrls.filter((url) => url && url.includes("linkedin.com"))
    if (validUrls.length === 0) {
      logger.error("No valid LinkedIn profile URLs found in array:", profileUrls)
      throw new Error("No valid LinkedIn profile URLs found")
    }

    const webhookEndpoint = encodeURIComponent(`${webhookBaseUrl}/linkedin/webhook/timeline`)
    const url = `https://api.brightdata.com/datasets/v3/trigger?dataset_id=gd_l1viktl72bvl7bjuj0&endpoint=${webhookEndpoint}&auth_header=${authHeader}&format=json&uncompressed_webhook=true&include_errors=true&limit_per_input=${CONFIG.linkedin.maxPostsPerProfile}`

    logger.info("Triggering LinkedIn posts scraping via BrightData:", {
      profileUrls: validUrls,
      webhookEndpoint: `${webhookBaseUrl}/linkedin/webhook/timeline`,
      maxPostsPerProfile: CONFIG.linkedin.maxPostsPerProfile,
    })

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${brightDataBearer}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        input: [{ url: validUrls[0] }], // Currently using first URL only
      }),
    })

    if (!response.ok) {
      const errorBody = await response.text()
      logger.error("BrightData API error for posts scraping:", {
        status: response.status,
        statusText: response.statusText,
        body: errorBody,
        profileUrls: validUrls,
      })
      throw new Error(`BrightData API error ${response.status}: ${errorBody}`)
    }

    const responseData = await response.json()
    logger.info("LinkedIn posts scraping job started successfully:", {
      profileUrls: validUrls,
      snapshotId: responseData.snapshot_id,
      responseData,
    })

    return {
      success: true,
      snapshotId: responseData.snapshot_id,
    }
  } catch (error) {
    logger.error("Failed to start LinkedIn posts scraping:", {
      error: error instanceof Error ? error.message : String(error),
      profileUrls,
    })
    throw error
  }
}
