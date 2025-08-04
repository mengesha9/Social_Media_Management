import logger from "@squib/logger"
import { PlatformPost } from "../PlatformClient"
import { CONFIG } from "../../config"
import fs from "fs"

export async function sendLinkedInTextPost(content: string, personSub: string, token: string) {
  try {
    const urn = `urn:li:person:${personSub}`

    // Handle both string and LinkedInPostContent inputs for backward compatibility
    let textContent: string
    if (typeof content === "string") {
      textContent = content
    } else {
      // Handle object case - assume it has a text property
      textContent = (content as any).text || String(content)
    }

    const postPayload = {
      author: urn,
      lifecycleState: "PUBLISHED",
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
    
    // LinkedIn returns the post ID in the X-RestLi-Id header
    const postId = response.headers.get('X-RestLi-Id') || response.headers.get('x-restli-id') || `linkedin_${Date.now()}`
    
    // LinkedIn post URLs use the format: https://www.linkedin.com/feed/update/urn:li:share:SHARE_ID
    const postUrl = postId.includes('urn:li:share:') 
      ? `https://www.linkedin.com/feed/update/${postId}`
      : `https://linkedin.com/posts/${personSub}_${postId}`

    const post: PlatformPost = {
      id: postId,
      text: textContent,
      authorId: urn,
      createdAt: new Date(),
      likes: 0,
      shares: 0,
      replies: 0,
      url: postUrl,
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
  jobId: string,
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

    const webhookEndpoint = encodeURIComponent(
      `${webhookBaseUrl}/linkedin/webhook/profile/${jobId}`,
    )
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
  jobId: string,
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

    logger.info("Calling Linkedin Posts...")

    const webhookEndpoint = `${webhookBaseUrl}/linkedin/webhook/timeline/${jobId}`
    // Use correct posts dataset with required parameters
    const url = `https://api.brightdata.com/datasets/v3/trigger?dataset_id=gd_lyy3tktm25m4avu764&endpoint=${encodeURIComponent(webhookEndpoint)}&auth_header=${authHeader}&format=json&uncompressed_webhook=true&include_errors=true&type=discover_new&discover_by=profile_url&max_posts=${CONFIG.linkedin.maxPostsPerProfile}`

    logger.info("Triggering LinkedIn posts scraping via BrightData:", {
      profileUrls: validUrls,
      webhookEndpoint: `${webhookBaseUrl}/linkedin/webhook/timeline/${jobId}`,
      encodedWebhookEndpoint: encodeURIComponent(webhookEndpoint),
      fullApiUrl: url,
      webhookBaseUrl,
      authHeader: authHeader ? "***SET***" : "NOT_SET",
      datasetId: "gd_lyy3tktm25m4avu764",
      maxPosts: CONFIG.linkedin.maxPostsPerProfile,
    })

    // Use correct request body format with date range
    const requestBody = [
      {
        url: validUrls[0], // Currently using first URL only
      },
    ]

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${brightDataBearer}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorBody = await response.text()
      logger.error("BrightData API error for posts scraping:", {
        status: response.status,
        statusText: response.statusText,
        body: errorBody,
        profileUrls: validUrls,
        requestBody,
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

/**
 * Upload an image to LinkedIn and get the asset URN
 * @param imageUrl - URL of the image to upload
 * @param personSub - LinkedIn person sub (user ID)
 * @param token - LinkedIn access token
 * @returns Asset URN of the uploaded image
 */
async function uploadImageToLinkedIn(
  imageUrl: string,
  personSub: string,
  token: string,
): Promise<string> {
  try {
    logger.info(`Starting LinkedIn image upload for: ${imageUrl}`)

    // Step 1: Register the upload
    const registerPayload = {
      registerUploadRequest: {
        owner: `urn:li:person:${personSub}`,
        recipes: ["urn:li:digitalmediaRecipe:feedshare-image"],
        serviceRelationships: [
          {
            identifier: "urn:li:userGeneratedContent",
            relationshipType: "OWNER",
          },
        ],
        supportedUploadMechanism: ["SYNCHRONOUS_UPLOAD"],
      },
    }

    const registerResponse = await fetch(
      "https://api.linkedin.com/v2/assets?action=registerUpload",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "X-Restli-Protocol-Version": "2.0.0",
        },
        body: JSON.stringify(registerPayload),
      },
    )

    if (!registerResponse.ok) {
      const errorBody = await registerResponse.text()
      throw new Error(`LinkedIn register upload error ${registerResponse.status}: ${errorBody}`)
    }

    const registerData = await registerResponse.json()
    const uploadUrl =
      registerData.value.uploadMechanism[
        "com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"
      ].uploadUrl
    const assetUrn = registerData.value.asset

    logger.info(`LinkedIn upload registered, asset URN: ${assetUrn}`)

    // Step 2: Download the image from the URL (Supabase signed URL)
    const imageResponse = await fetch(imageUrl)
    if (!imageResponse.ok) {
      throw new Error(`Failed to fetch image: ${imageResponse.status}`)
    }

    const imageBuffer = await imageResponse.arrayBuffer()
    const imageData = Buffer.from(imageBuffer)

    logger.info(`Downloaded image: ${imageData.length} bytes`)

    // Step 3: Upload the image binary to LinkedIn
    const uploadResponse = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/octet-stream",
      },
      body: imageData,
    })

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text()
      throw new Error(`LinkedIn image upload error ${uploadResponse.status}: ${errorText}`)
    }

    logger.info(`LinkedIn image uploaded successfully: ${assetUrn}`)
    return assetUrn
  } catch (error) {
    logger.error("Failed to upload image to LinkedIn:", error)
    throw error
  }
}

/**
 * Send a LinkedIn post with images
 * @param content - Text content of the post
 * @param personSub - LinkedIn person sub (user ID)
 * @param token - LinkedIn access token
 * @param imageUrls - Array of image URLs to upload and attach
 * @returns Platform post data
 */
export async function sendLinkedInPostWithImages(
  content: string,
  personSub: string,
  token: string,
  imageUrls?: string[],
): Promise<PlatformPost> {
  try {
    const urn = `urn:li:person:${personSub}`

    // Handle both string and LinkedInPostContent inputs for backward compatibility
    let textContent: string
    if (typeof content === "string") {
      textContent = content
    } else {
      // Handle object case - assume it has a text property
      textContent = (content as any).text || String(content)
    }

    // If no images provided, use text-only post
    if (!imageUrls || imageUrls.length === 0) {
      return sendLinkedInTextPost(textContent, personSub, token)
    }

    // Upload all images and collect asset URNs
    logger.info(`Uploading ${imageUrls.length} images to LinkedIn`)
    const assetUrns: string[] = []

    for (const imageUrl of imageUrls) {
      try {
        const assetUrn = await uploadImageToLinkedIn(imageUrl, personSub, token)
        assetUrns.push(assetUrn)
      } catch (error) {
        logger.error(`Failed to upload image ${imageUrl}:`, error)
        // Continue with other images rather than failing entirely
      }
    }

    if (assetUrns.length === 0) {
      logger.warn("No images uploaded successfully, falling back to text-only post")
      return sendLinkedInTextPost(textContent, personSub, token)
    }

    // Create post with images
    const postPayload = {
      author: urn,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: {
            text: textContent,
          },
          shareMediaCategory: "IMAGE",
          media: assetUrns.map((assetUrn) => ({
            status: "READY",
            media: assetUrn,
          })),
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

    // LinkedIn returns the post ID in the X-RestLi-Id header
    const postId = response.headers.get('X-RestLi-Id') || response.headers.get('x-restli-id') || `linkedin_${Date.now()}`
    
    // LinkedIn post URLs use the format: https://www.linkedin.com/feed/update/urn:li:share:SHARE_ID
    const postUrl = postId.includes('urn:li:share:') 
      ? `https://www.linkedin.com/feed/update/${postId}`
      : `https://linkedin.com/posts/${personSub}_${postId}`

    const post: PlatformPost = {
      id: postId,
      text: textContent,
      authorId: urn,
      createdAt: new Date(),
      likes: 0,
      shares: 0,
      replies: 0,
      url: postUrl,
      metadata: {
        platform: "linkedin",
        hasImages: true,
        imageCount: assetUrns.length,
      },
    }

    logger.info(`LinkedIn post with ${assetUrns.length} images created successfully:`, post.id)
    return post
  } catch (error) {
    logger.error("Failed to create LinkedIn post with images:", error)
    throw error
  }
}
