import logger from "@squib/logger"
import { PlatformPost } from "../PlatformClient"
import { CONFIG } from "../../config"
import fs from "fs"
import { stripKnowledgeMarkers } from "../../utils/knowledge"

/**
 * Ensures a LinkedIn post ID is in the correct URN format
 * Preserves existing URN format if already present, otherwise defaults to ugcPost format
 * which is more commonly used for social actions like comments and reactions
 */
function ensureLinkedInUrn(postId: string): string {
  // If it's already a URN, return as-is
  if (postId.startsWith("urn:li:")) {
    return postId
  }

  // Default to ugcPost format for social actions (comments, reactions, etc.)
  // This is the format that LinkedIn's social action APIs typically expect
  return `urn:li:ugcPost:${postId}`
}

/**
 * Ensures a LinkedIn post ID is in the correct URN format
 * Preserves existing URN format if already present, otherwise defaults to ugcPost format
 * which is more commonly used for social actions like comments and reactions
 */
function ensureLinkedInUrn(postId: string): string {
  // If it's already a URN, return as-is
  if (postId.startsWith("urn:li:")) {
    return postId
  }

  // Default to ugcPost format for social actions (comments, reactions, etc.)
  // This is the format that LinkedIn's social action APIs typically expect
  return `urn:li:ugcPost:${postId}`
}

/**
 * Check if a URL points to a video file based on extension
 */
function isVideoUrl(url: string): boolean {
  const videoExtensions = [".mp4"]
  const urlLower = url.toLowerCase()
  return videoExtensions.some((ext) => urlLower.includes(ext))
}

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

    const sanitizedText = stripKnowledgeMarkers(textContent)

    // Use the new Posts API (Content API)
    const postPayload = {
      author: urn,
      commentary: sanitizedText,
      visibility: "PUBLIC",
      distribution: {
        feedDistribution: "MAIN_FEED",
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    }

    const response = await fetch("https://api.linkedin.com/rest/posts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "LinkedIn-Version": "202509",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(postPayload),
    })
    if (!response.ok) {
      const errorBody = await response.text()
      throw new Error(`LinkedIn API error ${response.status}: ${errorBody}`)
    }

    // The Posts API returns the post ID in the X-RestLi-Id header as a URN
    const postId =
      response.headers.get("X-RestLi-Id") ||
      response.headers.get("x-restli-id") ||
      response.headers.get("x-linkedin-id") ||
      `linkedin_${Date.now()}`

    // Posts API returns URNs in format: urn:li:share:ID or urn:li:ugcPost:ID
    // LinkedIn post URLs use the format: https://www.linkedin.com/feed/update/POST_URN
    const postUrl = postId.includes("urn:li:")
      ? `https://www.linkedin.com/feed/update/${postId}`
      : `https://linkedin.com/posts/${personSub}_${postId}`

    const post: PlatformPost = {
      id: postId,
      text: sanitizedText,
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
      patch: {
        $set: {
          lifecycleState: "DRAFT",
        },
      },
    }

    // Update the post to DRAFT state using the new Posts API
    const response = await fetch(
      `https://api.linkedin.com/rest/posts/${encodeURIComponent(postId)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "LinkedIn-Version": "202509",
          "X-Restli-Protocol-Version": "2.0.0",
          "X-HTTP-Method-Override": "PARTIAL_UPDATE",
        },
        body: JSON.stringify(updatePayload),
      },
    )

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
async function startGettingLinkedinPosts(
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
 * Upload a video to LinkedIn using the Assets API for UGC compatibility
 * @param videoUrl - URL of the video to upload
 * @param personSub - LinkedIn person sub (user ID)
 * @param token - LinkedIn access token
 * @returns Asset URN of the uploaded video
 */
async function uploadVideoToLinkedIn(
  videoUrl: string,
  personSub: string,
  token: string,
): Promise<string> {
  try {
    logger.info(`Starting LinkedIn video upload for: ${videoUrl}`)

    // Step 1: Download the video to get file size
    const videoResponse = await fetch(videoUrl)
    if (!videoResponse.ok) {
      throw new Error(`Failed to fetch video: ${videoResponse.status}`)
    }

    const videoBuffer = await videoResponse.arrayBuffer()
    const videoData = Buffer.from(videoBuffer)
    const fileSizeBytes = videoData.length

    logger.info(`Downloaded video: ${fileSizeBytes} bytes`)

    // Validate video size (LinkedIn max is 500MB for standard uploads, 5GB for special cases)
    const maxVideoSize = 500 * 1024 * 1024 // 500MB in bytes
    const absoluteMaxSize = 5 * 1024 * 1024 * 1024 // 5GB absolute max

    if (fileSizeBytes > absoluteMaxSize) {
      throw new Error(
        `Video file too large: ${(fileSizeBytes / (1024 * 1024)).toFixed(2)}MB (max: ${(absoluteMaxSize / (1024 * 1024)).toFixed(0)}MB)`,
      )
    }

    if (fileSizeBytes > maxVideoSize) {
      logger.warn(
        `Video size ${(fileSizeBytes / (1024 * 1024)).toFixed(2)}MB exceeds recommended limit of 500MB`,
      )
    }

    // Validate minimum size
    const minVideoSize = 75 * 1024 // 75KB minimum
    if (fileSizeBytes < minVideoSize) {
      throw new Error(`Video file too small: ${(fileSizeBytes / 1024).toFixed(2)}KB (min: 75KB)`)
    }

    // Step 2: Initialize video upload
    const initializePayload = {
      initializeUploadRequest: {
        owner: `urn:li:person:${personSub}`,
        fileSizeBytes: fileSizeBytes,
        uploadCaptions: false,
        uploadThumbnail: false,
      },
    }

    const initializeResponse = await fetch(
      "https://api.linkedin.com/rest/videos?action=initializeUpload",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "LinkedIn-Version": "202509",
          "X-Restli-Protocol-Version": "2.0.0",
        },
        body: JSON.stringify(initializePayload),
      },
    )

    if (!initializeResponse.ok) {
      const errorBody = await initializeResponse.text()
      logger.error(
        `LinkedIn initialize video upload error ${initializeResponse.status}: ${errorBody},${personSub},${videoUrl}`,
      )
      throw new Error(
        `LinkedIn initialize video upload error ${initializeResponse.status}: ${errorBody}`,
      )
    }

    const initializeData = await initializeResponse.json()
    const { video: videoUrn, uploadToken, uploadInstructions } = initializeData.value

    logger.info(`LinkedIn video upload initialized, video URN: ${videoUrn}`)

    // Step 3: Upload video parts according to instructions
    const uploadedPartIds: string[] = []

    for (const instruction of uploadInstructions) {
      const { uploadUrl, firstByte, lastByte } = instruction

      // Extract the chunk from the video data
      const chunkSize = lastByte - firstByte + 1
      const chunk = videoData.slice(firstByte, lastByte + 1)

      logger.info(`Uploading video chunk: bytes ${firstByte}-${lastByte} (${chunkSize} bytes)`)

      const uploadResponse = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": "application/octet-stream",
        },
        body: chunk,
      })

      if (!uploadResponse.ok) {
        const errorText = await uploadResponse.text()
        throw new Error(`LinkedIn video chunk upload error ${uploadResponse.status}: ${errorText}`)
      }

      // Capture the ETag from the response header
      const etag = uploadResponse.headers.get("etag")
      if (etag) {
        // Remove quotes from ETag if present
        const cleanEtag = etag.replace(/"/g, "")
        uploadedPartIds.push(cleanEtag)
        logger.info(`Video chunk uploaded successfully, ETag: ${cleanEtag}`)
      } else {
        throw new Error("No ETag returned from video chunk upload")
      }
    }

    // Step 4: Finalize the video upload
    const finalizePayload = {
      finalizeUploadRequest: {
        video: videoUrn,
        uploadToken: uploadToken,
        uploadedPartIds: uploadedPartIds,
      },
    }

    const finalizeResponse = await fetch(
      "https://api.linkedin.com/rest/videos?action=finalizeUpload",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "LinkedIn-Version": "202509",
          "X-Restli-Protocol-Version": "2.0.0",
        },
        body: JSON.stringify(finalizePayload),
      },
    )

    if (!finalizeResponse.ok) {
      const errorBody = await finalizeResponse.text()
      throw new Error(
        `LinkedIn finalize video upload error ${finalizeResponse.status}: ${errorBody}`,
      )
    }

    logger.info(`LinkedIn video uploaded and finalized successfully: ${videoUrn}`)

    // Step 5: Poll for video processing status (with timeout)
    const maxPollingTime = 30000 // 30 seconds max
    const pollInterval = 3000 // Check every 3 seconds
    const startTime = Date.now()

    while (Date.now() - startTime < maxPollingTime) {
      await new Promise((resolve) => setTimeout(resolve, pollInterval))

      try {
        const statusResponse = await fetch(
          `https://api.linkedin.com/rest/videos/${encodeURIComponent(videoUrn)}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              "LinkedIn-Version": "202509",
              "X-Restli-Protocol-Version": "2.0.0",
            },
          },
        )

        if (statusResponse.ok) {
          const statusData = await statusResponse.json()
          logger.info(`Video status: ${statusData.status}`)

          // Check if video is ready
          if (statusData.status === "AVAILABLE") {
            logger.info("Video is ready for posting")
            break
          } else if (statusData.status === "PROCESSING_FAILED") {
            throw new Error(
              `Video processing failed: ${statusData.processingFailureReason || "Unknown reason"}`,
            )
          }
          // If still processing, continue polling
        }
      } catch (statusError) {
        logger.warn(`Failed to check video status: ${statusError}`)
        // Continue anyway - video might still be processing
      }
    }

    return videoUrn
  } catch (error) {
    logger.error("Failed to upload video to LinkedIn:", error)
    throw error
  }
}

/**
 * Upload an image to LinkedIn using the new Images API
 * @param imageUrl - URL of the image to upload
 * @param personSub - LinkedIn person sub (user ID)
 * @param token - LinkedIn access token
 * @returns Image URN of the uploaded image
 */
async function uploadImageToLinkedIn(
  imageUrl: string,
  personSub: string,
  token: string,
): Promise<string> {
  try {
    logger.info(`Starting LinkedIn image upload for: ${imageUrl}`)

    // Step 1: Initialize the image upload using the new Images API
    const initializePayload = {
      initializeUploadRequest: {
        owner: `urn:li:person:${personSub}`,
      },
    }

    const initializeResponse = await fetch(
      "https://api.linkedin.com/rest/images?action=initializeUpload",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "LinkedIn-Version": "202509",
          "X-Restli-Protocol-Version": "2.0.0",
        },
        body: JSON.stringify(initializePayload),
      },
    )

    if (!initializeResponse.ok) {
      const errorBody = await initializeResponse.text()
      throw new Error(
        `LinkedIn initialize image upload error ${initializeResponse.status}: ${errorBody}`,
      )
    }

    const initializeData = await initializeResponse.json()
    const { uploadUrl, image: imageUrn } = initializeData.value

    logger.info(`LinkedIn image upload initialized, image URN: ${imageUrn}`)

    // Step 2: Download the image from the URL (Supabase signed URL)
    const imageResponse = await fetch(imageUrl)
    if (!imageResponse.ok) {
      throw new Error(`Failed to fetch image: ${imageResponse.status}`)
    }

    const imageBuffer = await imageResponse.arrayBuffer()
    const imageData = Buffer.from(imageBuffer)

    logger.info(`Downloaded image: ${imageData.length} bytes`)

    // Step 3: Upload the image binary to LinkedIn using PUT (not POST)
    const uploadResponse = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": "application/octet-stream",
      },
      body: imageData,
    })

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text()
      throw new Error(`LinkedIn image upload error ${uploadResponse.status}: ${errorText}`)
    }

    logger.info(`LinkedIn image uploaded successfully: ${imageUrn}`)

    // Step 4: Poll for image processing status (optional but recommended)
    const maxPollingTime = 10000 // 10 seconds max for images
    const pollInterval = 1000 // Check every 1 second
    const startTime = Date.now()

    while (Date.now() - startTime < maxPollingTime) {
      await new Promise((resolve) => setTimeout(resolve, pollInterval))

      try {
        const statusResponse = await fetch(
          `https://api.linkedin.com/rest/images/${encodeURIComponent(imageUrn)}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              "LinkedIn-Version": "202509",
              "X-Restli-Protocol-Version": "2.0.0",
            },
          },
        )

        if (statusResponse.ok) {
          const statusData = await statusResponse.json()

          if (statusData.status === "AVAILABLE") {
            logger.info("Image is ready for posting")
            break
          } else if (statusData.status === "PROCESSING_FAILED") {
            throw new Error(`Image processing failed`)
          }
        }
      } catch (statusError) {
        logger.warn(`Failed to check image status: ${statusError}`)
        // Continue anyway - image might still be processing
        break
      }
    }

    return imageUrn
  } catch (error) {
    logger.error("Failed to upload image to LinkedIn:", error)
    throw error
  }
}

/**
 * Send a LinkedIn post with videos
 * @param content - Text content of the post
 * @param personSub - LinkedIn person sub (user ID)
 * @param token - LinkedIn access token
 * @param videoUrls - Array of video URLs to upload and attach
 * @returns Platform post data
 */
async function sendLinkedInPostWithVideos(
  content: string,
  personSub: string,
  token: string,
  videoUrls?: string[],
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

    const sanitizedText = stripKnowledgeMarkers(textContent)

    // If no videos provided, use text-only post
    if (!videoUrls || videoUrls.length === 0) {
      return sendLinkedInTextPost(sanitizedText, personSub, token)
    }

    // LinkedIn typically supports only one video per post
    if (videoUrls.length > 1) {
      logger.warn(`LinkedIn only supports one video per post. Using first video only.`)
    }

    // Upload the video and get video URN
    logger.info(`Uploading video to LinkedIn`)
    let videoUrn: string

    try {
      videoUrn = await uploadVideoToLinkedIn(videoUrls[0], personSub, token)
    } catch (error: any) {
      logger.error(`Failed to upload video ${videoUrls[0]}:`, error)

      // Provide specific error messages based on the failure
      if (error.message?.includes("too large")) {
        throw new Error(
          "Video file is too large. LinkedIn videos must be under 5GB. Please compress your video and try again.",
        )
      } else if (
        error.message?.includes("processing failed") ||
        error.message?.includes("PROCESSING_FAILED")
      ) {
        throw new Error(
          "LinkedIn was unable to process your video. Please ensure it's in MP4 format and between 3 seconds and 30 minutes long.",
        )
      } else if (error.message?.includes("401") || error.message?.includes("403")) {
        throw new Error(
          "Authentication error while uploading video. Please reconnect your LinkedIn account.",
        )
      } else if (error.message?.includes("timeout")) {
        throw new Error(
          "Video upload timed out. Please check your internet connection and try again.",
        )
      }

      // Generic error for unknown issues
      throw new Error(
        "Failed to upload video to LinkedIn. Our team has been notified and will investigate. You can try again later or post without media.",
      )
    }

    // Wait for video to be ready before creating post
    // Note: The video must be AVAILABLE status before we can post it

    // Create post with video using the new Posts API (Content API)
    const postPayload = {
      author: urn,
      commentary: sanitizedText,
      visibility: "PUBLIC",
      distribution: {
        feedDistribution: "MAIN_FEED",
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      content: {
        media: {
          title: "Video Post",
          id: videoUrn,
        },
      },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    }

    const response = await fetch("https://api.linkedin.com/rest/posts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "LinkedIn-Version": "202509",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(postPayload),
    })

    if (!response.ok) {
      const errorBody = await response.text()
      throw new Error(`LinkedIn API error ${response.status}: ${errorBody}`)
    }

    // LinkedIn returns the post ID in the X-RestLi-Id header
    const postId =
      response.headers.get("X-RestLi-Id") ||
      response.headers.get("x-restli-id") ||
      `linkedin_${Date.now()}`

    // LinkedIn post URLs use the format: https://www.linkedin.com/feed/update/urn:li:share:SHARE_ID
    const postUrl = postId.includes("urn:li:share:")
      ? `https://www.linkedin.com/feed/update/${postId}`
      : `https://linkedin.com/posts/${personSub}_${postId}`

    const post: PlatformPost = {
      id: postId,
      text: sanitizedText,
      authorId: urn,
      createdAt: new Date(),
      likes: 0,
      shares: 0,
      replies: 0,
      url: postUrl,
      metadata: {
        platform: "linkedin",
        hasVideo: true,
        videoCount: 1,
      },
    }

    logger.info(`LinkedIn post with video created successfully:`, post.id)
    return post
  } catch (error) {
    logger.error("Failed to create LinkedIn post with video:", error)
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

    const sanitizedText = stripKnowledgeMarkers(textContent)

    // If no images provided, use text-only post
    if (!imageUrls || imageUrls.length === 0) {
      return sendLinkedInTextPost(sanitizedText, personSub, token)
    }

    // Check if any URLs are videos
    const hasVideo = imageUrls.some((url) => isVideoUrl(url))

    if (hasVideo) {
      // If we have a video, use the video upload function
      // Note: LinkedIn only supports one video per post
      const videoUrls = imageUrls.filter((url) => isVideoUrl(url))
      logger.info(`Detected video in media URLs, switching to video post handler`)
      return sendLinkedInPostWithVideos(sanitizedText, personSub, token, videoUrls)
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
      logger.error("Failed to upload any images to LinkedIn")
      throw new Error(
        "Failed to upload media to LinkedIn. Our team has been notified and will investigate. You can try again later or post without media.",
      )
    }

    // Create post with images using the new Posts API
    // For multiple images, we use multiImage content type
    const postPayload = {
      author: urn,
      commentary: sanitizedText,
      visibility: "PUBLIC",
      distribution: {
        feedDistribution: "MAIN_FEED",
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      content:
        assetUrns.length > 1
          ? {
              multiImage: {
                images: assetUrns.map((assetUrn) => ({
                  id: assetUrn,
                })),
              },
            }
          : {
              media: {
                title: "Image Post",
                id: assetUrns[0],
              },
            },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    }

    const response = await fetch("https://api.linkedin.com/rest/posts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "LinkedIn-Version": "202509",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(postPayload),
    })

    if (!response.ok) {
      const errorBody = await response.text()
      throw new Error(`LinkedIn API error ${response.status}: ${errorBody}`)
    }

    // LinkedIn returns the post ID in the X-RestLi-Id header
    const postId =
      response.headers.get("X-RestLi-Id") ||
      response.headers.get("x-restli-id") ||
      `linkedin_${Date.now()}`

    // LinkedIn post URLs use the format: https://www.linkedin.com/feed/update/urn:li:share:SHARE_ID
    const postUrl = postId.includes("urn:li:share:")
      ? `https://www.linkedin.com/feed/update/${postId}`
      : `https://linkedin.com/posts/${personSub}_${postId}`

    const post: PlatformPost = {
      id: postId,
      text: sanitizedText,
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

/**
 * Send a reaction (like) to a LinkedIn post using the Reactions API
 * @param postId - The post ID or URN to react to
 * @param personSub - LinkedIn person sub (user ID)
 * @param token - LinkedIn access token
 * @param reactionType - Type of reaction (defaults to LIKE)
 * @returns Success status
 */
export async function sendLinkedInReaction(
  postId: string,
  personSub: string,
  token: string,
  reactionType:
    | "LIKE"
    | "PRAISE"
    | "EMPATHY"
    | "INTEREST"
    | "APPRECIATION"
    | "ENTERTAINMENT" = "LIKE",
): Promise<boolean> {
  try {
    logger.info(
      `Sending LinkedIn ${reactionType} reaction to post ${postId} with personSub ${personSub}`,
    )

    const actorUrn = `urn:li:person:${personSub}`
    
    // Extract numeric ID if needed
    const numericId = postId.startsWith("urn:li:") 
      ? postId.split(":").pop() 
      : postId

    // Try multiple URN formats - LinkedIn reactions API is picky about URN format
    // Order based on LinkedIn API docs (2024/2025): share URN is most commonly used for reactions
    const urnFormatsToTry = [
      `urn:li:share:${numericId}`,        // PRIMARY: LinkedIn docs show this format for reactions
      `urn:li:activity:${numericId}`,     // For reshared/activity content
      `urn:li:ugcPost:${numericId}`,      // UGC posts (less common for reactions API)
    ]

    let lastError: Error | null = null

    for (const rootUrn of urnFormatsToTry) {
      try {
        logger.info(`Trying to send reaction with rootUrn ${rootUrn} and actorUrn ${actorUrn}`)

        // Use v2 Reactions API with current version header
        // LinkedIn API version 202410 was sunset - using 202505 (May 2025) or later
        // Add timeout to prevent hanging (30 seconds)
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 30000)

        try {
          const response = await fetch(
            `https://api.linkedin.com/v2/reactions?actor=${encodeURIComponent(actorUrn)}`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
                "LinkedIn-Version": "202507",  // Current version (July 2025) - 202410 was sunset
                "X-Restli-Protocol-Version": "2.0.0",
              },
              body: JSON.stringify({
                root: rootUrn,
                reactionType: reactionType,
              }),
              signal: controller.signal,
            },
          )

          clearTimeout(timeoutId)

          if (response.ok) {
            logger.info(`✅ Successfully sent ${reactionType} reaction to LinkedIn post: ${rootUrn}`)
            return true
          }

          const errorBody = await response.text()
          
          // If 404, try next URN format
          if (response.status === 404) {
            logger.warn(`❌ Post not found with URN format ${rootUrn} (404), trying next format...`)
            lastError = new Error(`LinkedIn API error ${response.status}: ${errorBody}`)
            continue
          }

          // For other errors (400, 403, etc.), log but don't throw immediately - might be URN format issue
          if (response.status < 500) {
            logger.warn(`⚠️ LinkedIn API returned ${response.status} for URN ${rootUrn}: ${errorBody}. Trying next format...`)
            lastError = new Error(`LinkedIn API error ${response.status}: ${errorBody}`)
            continue
          }

          // For 5xx errors, throw immediately (server issue, not format issue)
          logger.error(`LinkedIn Reactions API server error ${response.status}:`, errorBody)
          throw new Error(`LinkedIn API error ${response.status}: ${errorBody}`)

        } finally {
          clearTimeout(timeoutId)
        }

      } catch (error: any) {
        // Handle timeout specifically
        if (error?.name === 'TimeoutError' || error?.code === 'ETIMEDOUT') {
          logger.warn(`⏱️ Timeout with URN format ${rootUrn}, trying next format...`)
          lastError = error
          continue
        }

        // Handle abort signal (timeout)
        if (error?.name === 'AbortError') {
          logger.warn(`⏱️ Request aborted (timeout) with URN format ${rootUrn}, trying next format...`)
          lastError = error
          continue
        }

        // If it's a network error and not explicitly a timeout, try next format
        if (error instanceof TypeError && error.message.includes('fetch failed')) {
          logger.warn(`🌐 Network error with URN format ${rootUrn}, trying next format...`, error.message)
          lastError = error
          continue
        }

        // Re-throw other unexpected errors
        throw error
      }
    }

    // All URN formats failed
    logger.error(`Failed to send reaction - tried all URN formats: ${urnFormatsToTry.join(", ")}`)
    throw lastError || new Error(`Post not found with any URN format`)
  } catch (error) {
    logger.error("Failed to send LinkedIn reaction:", error)
    throw error
  }
}

/**
 * Remove a reaction from a LinkedIn post using the Reactions API
 * @param postId - The post ID or URN to remove reaction from
 * @param personSub - LinkedIn person sub (user ID)
 * @param token - LinkedIn access token
 * @returns Success status
 */
export async function removeLinkedInReaction(
  postId: string,
  personSub: string,
  token: string,
): Promise<boolean> {
  try {
    logger.info(`Removing LinkedIn reaction from post ${postId}`)

    // Ensure the postId is in the correct URN format
    const rootUrn = ensureLinkedInUrn(postId)
    const actorUrn = `urn:li:person:${personSub}`

    const response = await fetch(
      `https://api.linkedin.com/v2/reactions/(actor:${encodeURIComponent(actorUrn)},entity:${encodeURIComponent(rootUrn)})`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "X-Restli-Protocol-Version": "2.0.0",
        },
      },
    )

    if (!response.ok && response.status !== 404) {
      const errorBody = await response.text()
      logger.error(`LinkedIn Reactions DELETE API error ${response.status}:`, errorBody)
      throw new Error(`LinkedIn API error ${response.status}: ${errorBody}`)
    }

    logger.info(`Successfully removed reaction from LinkedIn post: ${rootUrn}`)
    return true
  } catch (error) {
    logger.error("Failed to remove LinkedIn reaction:", error)
    throw error
  }
}

/**
 * Send a comment/reply to a LinkedIn post using the REST API
 * @param postId - The post ID or URN to comment on
 * @param content - The comment text
 * @param personSub - LinkedIn person sub (user ID)
 * @param token - LinkedIn access token
 * @param parentCommentId - Optional parent comment ID for nested replies
 * @returns The created comment data
 */
export async function sendLinkedInComment(
  postId: string,
  content: string,
  personSub: string,
  token: string,
  parentCommentId?: string,
): Promise<{
  id: string
  text: string
  createdAt: Date
  url?: string
}> {
  try {
    logger.info(`Sending LinkedIn comment to post ${postId}`)

    // Ensure the postId is in the correct URN format
    const objectUrn = ensureLinkedInUrn(postId)
    const actorUrn = `urn:li:person:${personSub}`

    // Updated payload structure for modern LinkedIn API
    const commentPayload: any = {
      actor: actorUrn,
      object: objectUrn,
      message: {
        text: content,
      },
    }

    // Add parent comment if this is a reply
    if (parentCommentId) {
      commentPayload.parentComment = parentCommentId
    }

    // Try the modern REST API first - this is the recommended approach for UGC Posts
    let response = await fetch(
      `https://api.linkedin.com/rest/socialActions/${encodeURIComponent(objectUrn)}/comments`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "LinkedIn-Version": "202409",
          "X-Restli-Protocol-Version": "2.0.0",
        },
        body: JSON.stringify(commentPayload),
      },
    )

    // If the REST API fails with UserGeneratedContent error, try the legacy v2 API with shares URN format
    if (!response.ok) {
      const errorBody = await response.text()
      logger.warn(`LinkedIn REST API failed with: ${response.status} ${errorBody}`)

      // Convert ugcPost URN to share URN format for legacy API compatibility
      const shareUrn = objectUrn.replace("urn:li:ugcPost:", "urn:li:activity:")
      logger.info(`Retrying with legacy API using share URN: ${shareUrn}`)

      const legacyPayload: any = {
        actor: actorUrn,
        object: shareUrn,
        message: {
          text: content,
        },
      }

      if (parentCommentId) {
        legacyPayload.parentComment = parentCommentId
      }

      response = await fetch(
        `https://api.linkedin.com/v2/socialActions/${encodeURIComponent(shareUrn)}/comments`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "X-Restli-Protocol-Version": "2.0.0",
          },
          body: JSON.stringify(legacyPayload),
        },
      )
    }

    if (!response.ok) {
      const errorBody = await response.text()
      logger.error(`LinkedIn Comments API error ${response.status}:`, errorBody)
      throw new Error(`LinkedIn API error ${response.status}: ${errorBody}`)
    }

    // The comment ID is returned in the X-RestLi-Id header
    const commentId =
      response.headers.get("X-RestLi-Id") ||
      response.headers.get("x-restli-id") ||
      `comment_${Date.now()}`

    const commentData = {
      id: commentId,
      text: content,
      createdAt: new Date(),
      url: `https://www.linkedin.com/feed/update/${objectUrn}`, // LinkedIn comment URL format
    }

    logger.info(`Successfully posted LinkedIn comment: ${commentId}`)
    return commentData
  } catch (error) {
    logger.error("Failed to send LinkedIn comment:", error)
    throw error
  }
}

/**
 * Create a reshare (repost) of a LinkedIn post using the Posts API
 * @param postId - The post ID or URN to reshare
 * @param personSub - LinkedIn person sub (user ID)
 * @param token - LinkedIn access token
 * @param commentary - Optional commentary to add to the reshare
 * @returns The created reshare post data
 */
export async function sendLinkedInReshare(
  postId: string,
  personSub: string,
  token: string,
  commentary?: string,
): Promise<{
  id: string
  text: string
  createdAt: Date
  url: string
}> {
  try {
    logger.info(`Creating LinkedIn reshare of post ${postId}`)

    // Ensure the postId is in the correct URN format
    const parentUrn = ensureLinkedInUrn(postId)
    const authorUrn = `urn:li:person:${personSub}`

    const resharePayload = {
      author: authorUrn,
      commentary: commentary || "",
      visibility: "PUBLIC",
      distribution: {
        feedDistribution: "MAIN_FEED",
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
      reshareContext: {
        parent: parentUrn,
      },
    }

    const response = await fetch("https://api.linkedin.com/rest/posts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "LinkedIn-Version": "202509",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(resharePayload),
    })

    if (!response.ok) {
      const errorBody = await response.text()
      logger.error(`LinkedIn Posts API error ${response.status}:`, errorBody)
      throw new Error(`LinkedIn API error ${response.status}: ${errorBody}`)
    }

    // The post ID is returned in the X-RestLi-Id header
    const reshareId =
      response.headers.get("X-RestLi-Id") ||
      response.headers.get("x-restli-id") ||
      `reshare_${Date.now()}`

    // LinkedIn post URLs use the format: https://www.linkedin.com/feed/update/POST_URN
    const postUrl = reshareId.includes("urn:li:")
      ? `https://www.linkedin.com/feed/update/${reshareId}`
      : `https://linkedin.com/posts/${personSub}_${reshareId}`

    const reshareData = {
      id: reshareId,
      text: commentary || `Reshared ${parentUrn}`,
      createdAt: new Date(),
      url: postUrl,
    }

    logger.info(`Successfully created LinkedIn reshare: ${reshareId}`)
    return reshareData
  } catch (error) {
    logger.error("Failed to create LinkedIn reshare:", error)
    throw error
  }
}
