import {
  actionsTable,
  agentsTable,
  and,
  db,
  eq,
  InferSelectModel,
  LinkedInAction,
  LinkedinAgentSettings,
  LinkedInCredentials,
  LinkedInSuccessData,
  sql,
} from "@squib/db"
import { decryptToken } from "@squib/encryption"
import logger from "@squib/logger"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { FullLinkedinAgent } from "../../types/agent"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { getSupabase } from "../../utils/getSupabase"
import { sendReauthNotification } from "../../utils/sendReauthNotification"
import {
  PlatformClient,
  PlatformPost,
  PlatformUser,
  PostContent,
  SearchOptions,
  TimelineOptions,
} from "../PlatformClient"
import { LinkedInInteractionClient } from "./interaction"
import { LinkedInPostClient } from "./post"
import { removeLinkedInReaction, sendLinkedInPostWithImages } from "./utils"

export class LinkedInClient extends PlatformClient {
  private tokenExpirationCheck: NodeJS.Timeout | null = null
  private agentData: FullLinkedinAgent
  private agentSettings: LinkedinAgentSettings
  private credentials: LinkedInCredentials
  private personSub: string = ""
  private personUrn: string = ""
  private postClient: LinkedInPostClient
  private interactionClient: LinkedInInteractionClient
  private runtime: SigmaRuntime
  private reauthNotified: boolean = false
  private expiringSoonNotified: boolean = false
  private proxyConfig: AgentProxyConfig

  constructor(
    agentData: FullLinkedinAgent,
    runtime?: SigmaRuntime,
    proxyConfig?: AgentProxyConfig,
  ) {
    super()
    this.agentData = agentData
    this.agentSettings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.proxyConfig = proxyConfig || { enabled: false }
    this.postClient = new LinkedInPostClient(agentData, runtime!)
    this.interactionClient = new LinkedInInteractionClient(agentData, runtime!)
    this.runtime = runtime!
  }

  async authenticate(): Promise<boolean> {
    try {
      logger.info("Authenticating LinkedIn client...")

      const creds = this.credentials as LinkedInCredentials
      if (!creds.accessToken || !creds.expiresAt) {
        logger.error("Missing required LinkedIn credentials (accessToken or expiresAt)")
        await this.markReauthRequired("LinkedIn credentials missing access token or expiry")
        return false
      }

      // Check if token is expired
      const now = new Date()
      const expiresAt = new Date(creds.expiresAt)

      if (now >= expiresAt) {
        logger.error(`LinkedIn access token expired at ${expiresAt.toISOString()}`)
        await this.markReauthRequired("LinkedIn access token expired")
        return false
      }

      // Decrypt the access token
      const decryptedToken = decryptToken(creds.accessToken)
      if (!decryptedToken) {
        logger.error("Failed to decrypt LinkedIn access token")
        await this.markReauthRequired("Failed to decrypt LinkedIn access token")
        return false
      }

      // Validate token with a test request using LinkedIn v2 API
      const userResponse = await fetch("https://api.linkedin.com/v2/me", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${decryptedToken}`,
          "LinkedIn-Version": "202401",
        },
      })

      if (!userResponse.ok) {
        const errorBody = await userResponse.text()
        logger.error(`Failed to get user info: ${userResponse.status} ${errorBody}`)
        await this.markReauthRequired(`LinkedIn token rejected (${userResponse.status})`)
        return false
      }

      const userInfo = await userResponse.json()
      if (!userInfo.id) {
        logger.error("Failed to get user info: no id found")
        return false
      }
      this.personUrn = `urn:li:person:${userInfo.id}`
      this.personSub = userInfo.id

      // Set up token expiration monitoring
      this.setupTokenExpirationMonitoring(expiresAt)

      this.isAuthenticated = true
      logger.info("LinkedIn authentication successful")
      return true
    } catch (error) {
      logger.error("LinkedIn authentication failed:", error)
      this.isAuthenticated = false
      await this.markReauthRequired("LinkedIn authentication failed")
      return false
    }
  }

  private setupTokenExpirationMonitoring(expiresAt: Date): void {
    const now = new Date()
    const timeUntilExpiration = expiresAt.getTime() - now.getTime()

    // Check every hour if we're within 24 hours of expiration
    const checkInterval = Math.min(timeUntilExpiration / 24, 60 * 60 * 1000) // 1 hour max

    this.tokenExpirationCheck = setInterval(async () => {
      const currentTime = new Date()
      if (currentTime >= expiresAt) {
        logger.warn("LinkedIn access token has expired! Agent will stop.")
        await this.markReauthRequired("LinkedIn access token expired")
      } else if (expiresAt.getTime() - currentTime.getTime() < 24 * 60 * 60 * 1000) {
        logger.warn("LinkedIn access token will expire within 24 hours!")
        const hoursRemaining = Math.floor(
          (expiresAt.getTime() - currentTime.getTime()) / (1000 * 60 * 60),
        )
        const timeRemaining =
          hoursRemaining > 0
            ? `${hoursRemaining} ${hoursRemaining === 1 ? "hour" : "hours"}`
            : "less than an hour"
        await this.sendExpiringSoonNotification(timeRemaining)
      }
    }, checkInterval)
  }

  private async markReauthRequired(reason: string): Promise<void> {
    if (this.reauthNotified) {
      return
    }
    this.reauthNotified = true

    logger.error("LinkedIn OAuth failure - re-authentication required", {
      agentId: this.agentData.id,
      userId: this.agentData.userId,
      reason,
      timestamp: new Date().toISOString(),
    })

    try {
      if (this.runtime && typeof this.runtime.stop === "function") {
        await this.runtime.stop()
      } else {
        await this.stop()
      }
    } catch (stopError) {
      logger.error("Failed to stop LinkedIn runtime during reauth handling", stopError)
    }

    try {
      await db
        .update(agentsTable)
        .set({
          status: "stopped",
          statusReason: `OAuth re-authentication required: ${reason}`,
          lastActivity: new Date(),
        })
        .where(eq(agentsTable.id, this.agentData.id))
    } catch (dbError) {
      logger.error("Failed to update agent status for LinkedIn reauth", dbError)
    }

    if (this.agentData.userId) {
      try {
        const supabase = getSupabase()
        await supabase.channel(`oauth-failure-${this.agentData.userId}`).send({
          type: "broadcast",
          event: "oauth_failure",
          payload: {
            agentId: this.agentData.id,
            error: reason,
            needsReauth: true,
            timestamp: new Date().toISOString(),
          },
        })
      } catch (broadcastError) {
        logger.error("Failed to broadcast LinkedIn OAuth failure", broadcastError)
      }
    }

    if (this.agentData.userId) {
      try {
        await sendReauthNotification(
          this.agentData.userId,
          this.agentData.id,
          "linkedin",
          "reauth_needed",
          reason,
        )
      } catch (emailError) {
        logger.error("Failed to send LinkedIn reauth email", emailError)
      }
    } else {
      logger.warn("Cannot send LinkedIn reauth email - agent has no userId", {
        agentId: this.agentData.id,
      })
    }
  }

  private async sendExpiringSoonNotification(timeRemaining: string): Promise<void> {
    if (this.expiringSoonNotified || this.reauthNotified) {
      return
    }

    if (!this.agentData.userId) {
      logger.warn("Cannot send LinkedIn expiring soon email - agent has no userId", {
        agentId: this.agentData.id,
      })
      return
    }

    try {
      await sendReauthNotification(
        this.agentData.userId,
        this.agentData.id,
        "linkedin",
        "expiring_soon",
        undefined,
        timeRemaining,
      )
      this.expiringSoonNotified = true
    } catch (error) {
      logger.error("Failed to send LinkedIn expiring soon email", error)
    }
  }

  async isValid(): Promise<boolean> {
    try {
      if (!this.isAuthenticated) {
        return false
      }

      const creds = this.credentials as LinkedInCredentials
      const now = new Date()
      const expiresAt = new Date(creds.expiresAt)

      return now < expiresAt
    } catch (error) {
      logger.error("LinkedIn validation check failed:", error)
      return false
    }
  }

  async createPost(content: PostContent): Promise<PlatformPost> {
    this.ensureAuthenticated()
    if (content) {
      // this is for actions being approved
      return this.postClient.sendPost(content.text)
    } else {
      const post = await this.postClient.createPost()
      if (!post) {
        throw new Error("Failed to create LinkedIn post")
      }
      return post
    }
  }

  async manualCreatePost(
    context: string,
    imageIds: string[],
    analyzeImages: boolean = false,
    generateVariations: boolean = false,
    actionId?: string,
    generateAIImages: boolean = false,
    aiImageCount: number = 1,
    aiImageModel:
      | "dall-e-3"
      | "gpt-image-1"
      | "flux-pro"
      | "flux-dev"
      | "flux-schnell" = "dall-e-3",
    customImagePrompt: string = "",
    knowledgeGroundingEnabled?: boolean,
    knowledgeGroundingMode: "loose" | "strict" = "loose",
    ephemeralContext?: string,
    urlContext?: string,
    videoIds: string[] = [],
  ) {
    this.ensureAuthenticated()
    return await this.postClient.manualCreatePost(
      context,
      imageIds,
      analyzeImages,
      generateVariations,
      actionId,
      generateAIImages,
      aiImageCount,
      aiImageModel,
      customImagePrompt,
      knowledgeGroundingEnabled,
      knowledgeGroundingMode,
      ephemeralContext,
      urlContext,
      videoIds,
    )
  }

  async approveAction(action: InferSelectModel<typeof actionsTable>): Promise<void> {
    this.ensureAuthenticated()
    if (action.client !== "linkedin") {
      throw new Error(
        "Action routed to incorrect client, this is LinkedIn but action isn't for LinkedIn",
      )
    }

    const actionData = action.data as any
    if (actionData.type === "post") {
      const originalArticleMetadata = actionData.articleMetadata

      // Check if a variation is selected and use that content instead
      let content = actionData.content
      const selectedIndex = (actionData as any).selectedIndex ?? 0
      let actualContentText: string

      if (actionData.variations && actionData.variations[selectedIndex]) {
        const variation = actionData.variations[selectedIndex]
        if (variation && variation.content) {
          actualContentText = variation.content
          content =
            typeof actionData.content === "string"
              ? variation.content
              : { ...actionData.content, text: variation.content }
        } else {
          actualContentText =
            typeof actionData.content === "string"
              ? actionData.content
              : actionData.content.text || ""
        }
      } else {
        actualContentText =
          typeof actionData.content === "string"
            ? actionData.content
            : actionData.content.text || ""
      }

      if (!actualContentText || actualContentText.trim() === "") {
        throw new Error("Cannot approve post: content is empty")
      }

      // Get memory ID if it exists for this action
      const memoryId = await this.runtime.getCache(`action_memory_${action.id}`)

      let postResult
      // Check if we have imageData (from user-media uploads)
      if (actionData.imageData && actionData.imageData.length > 0) {
        // Use image posting method for posts with user-media images
        if (!this.credentials.accessToken || this.credentials.accessToken.trim() === "") {
          throw new Error("LinkedIn access token is not configured")
        }

        const decryptedToken = decryptToken(this.credentials.accessToken)
        if (!decryptedToken || decryptedToken.trim() === "") {
          throw new Error("Failed to decrypt LinkedIn access token or token is empty")
        }

        // Extract URLs from imageData
        const imageUrls = actionData.imageData.map((img: any) => img.url)

        postResult = await sendLinkedInPostWithImages(
          actualContentText,
          this.personSub,
          decryptedToken,
          imageUrls,
        )
      } else if (
        actionData.content &&
        typeof actionData.content === "object" &&
        actionData.content.type === "image"
      ) {
        // Legacy support for old format
        if (!this.credentials.accessToken || this.credentials.accessToken.trim() === "") {
          throw new Error("LinkedIn access token is not configured")
        }

        const decryptedToken = decryptToken(this.credentials.accessToken)
        if (!decryptedToken || decryptedToken.trim() === "") {
          throw new Error("Failed to decrypt LinkedIn access token or token is empty")
        }

        postResult = await sendLinkedInPostWithImages(
          actualContentText,
          this.personSub,
          decryptedToken,
          actionData.content.url as string[],
        )
      } else {
        postResult = await this.postClient.sendPost(
          actualContentText,
          memoryId as string,
          action.id,
        )
      }

      // Increment post counter after successful approval
      this.postClient.incrementPostCounter()

      // Update the action with the result - store posted data like Twitter does
      const postedData: LinkedInSuccessData = {
        id: postResult.id,
        url: postResult.url,
        text: postResult.text,
        postedAt: postResult.createdAt,
      }

      const updatedData: LinkedInAction = {
        client: "linkedin",
        type: "post",
        content: actionData.content,
        url: postResult.url,
        posted: postedData,
        variations: actionData.variations,
        selectedIndex: actionData.selectedIndex,
        imageData: actionData.imageData,
        articleMetadata: originalArticleMetadata,
      }

      logger.info("Updating LinkedIn action after approval", {
        actionId: action.id,
        hasArticleMetadata: !!actionData.articleMetadata,
        contentLength: actualContentText.length,
        selectedIndex,
      })

      await db
        .update(actionsTable)
        .set({
          status: "approved",
          data: updatedData as any,
        })
        .where(eq(actionsTable.id, action.id))
    } else if (actionData.type === "like") {
      // Handle like actions for community engagement
      const postId = actionData.postId
      if (!postId) {
        throw new Error("Like action missing post ID")
      }

      // Execute the like using interaction client
      await this.interactionClient.executeReaction(postId, "LIKE")

      // Update the action to mark as approved
      await db
        .update(actionsTable)
        .set({
          status: "approved",
          data: actionData,
        })
        .where(eq(actionsTable.id, action.id))

      logger.info(`LinkedIn like executed for post ${postId}`)
    } else if (actionData.type === "reply") {
      // Handle reply actions for community engagement
      const postId = actionData.postId
      const content = actionData.content
      if (!postId || !content) {
        throw new Error("Reply action missing post ID or content")
      }

      // Check if a variation is selected and use that content instead
      let replyContent = content
      const selectedIndex = (actionData as any).selectedIndex ?? 0

      if (actionData.variations && actionData.variations[selectedIndex]) {
        const variation = actionData.variations[selectedIndex]
        if (variation && variation.content) {
          replyContent = variation.content
        }
      }

      // Check for duplicate replies to the same post before executing
      const existingReplies = await db
        .select()
        .from(actionsTable)
        .where(
          and(
            eq(actionsTable.agentId, this.agentData.id),
            eq(actionsTable.client, "linkedin"),
            eq(actionsTable.type, "reply"),
            eq(actionsTable.status, "approved"),
            sql`${actionsTable.data}->>'postId' = ${postId}`,
          ),
        )

      const normalizedNewContent = replyContent.trim().toLowerCase()
      for (const existingReply of existingReplies) {
        const existingData = existingReply.data as any
        if (!existingData || existingData.type !== "reply") continue

        // Check both the original content and the result text (what was actually posted)
        const existingContent = existingData.result?.text || existingData.content
        if (!existingContent) continue

        const normalizedExisting =
          typeof existingContent === "string" ? existingContent.trim().toLowerCase() : ""
        if (normalizedExisting === normalizedNewContent) {
          logger.warn(
            `[LinkedIn] Duplicate reply content for post ${postId}. Content "${replyContent.substring(0, 50)}..." was already posted. Skipping.`,
          )
          // Mark this action as rejected to prevent future attempts
          await db
            .update(actionsTable)
            .set({
              status: "rejected",
              data: {
                ...actionData,
                rejectionReason: "Duplicate reply - same content already posted to this post",
              },
            })
            .where(eq(actionsTable.id, action.id))
          return
        }
      }

      // Execute the reply using interaction client
      logger.info(`Executing LinkedIn reply to post ${postId} with content ${replyContent}`)
      const result = await this.interactionClient.executeComment(postId, replyContent)

      // Update the action data with the result
      const updatedActionData = {
        ...actionData,
        result: {
          id: result.id,
          text: result.text,
          createdAt: result.createdAt,
          url: result.url,
        },
      }

      // Update the action to mark as approved
      await db
        .update(actionsTable)
        .set({
          status: "approved",
          data: updatedActionData,
        })
        .where(eq(actionsTable.id, action.id))

      logger.info(`LinkedIn reply executed for post ${postId}, comment ID: ${result.id}`)
    } else if (actionData.type === "repost") {
      // Handle repost actions for community engagement
      const postId = actionData.postId
      const commentary = actionData.content || ""
      if (!postId) {
        throw new Error("Repost action missing post ID")
      }

      // Execute the repost using interaction client
      const result = await this.interactionClient.executeReshare(postId, commentary)

      // Update the action data with the result
      const updatedActionData = {
        ...actionData,
        result: {
          id: result.id,
          text: result.text,
          createdAt: result.createdAt,
          url: result.url,
        },
      }

      // Update the action to mark as approved
      await db
        .update(actionsTable)
        .set({
          status: "approved",
          data: updatedActionData,
        })
        .where(eq(actionsTable.id, action.id))

      logger.info(`LinkedIn repost executed for post ${postId}, reshare ID: ${result.id}`)
    } else {
      throw new Error(`Unsupported LinkedIn action type: ${actionData.type}`)
    }
  }

  async deletePost(postId: string): Promise<boolean> {
    this.ensureAuthenticated()
    return this.postClient.draftPost(postId)
  }

  async likePost(postId: string): Promise<boolean> {
    this.ensureAuthenticated()

    try {
      // Use the interaction client to execute the like
      return await this.interactionClient.executeReaction(postId, "LIKE")
    } catch (error) {
      logger.error("Failed to like LinkedIn post:", error)
      throw error
    }
  }

  async unlikePost(postId: string): Promise<boolean> {
    this.ensureAuthenticated()

    try {
      if (!this.credentials.accessToken) {
        throw new Error("LinkedIn access token is not configured")
      }

      const decryptedToken = decryptToken(this.credentials.accessToken)
      if (!decryptedToken || decryptedToken.trim() === "") {
        throw new Error("Failed to decrypt LinkedIn access token")
      }

      // Use the remove reaction utility function
      return await removeLinkedInReaction(postId, this.personSub, decryptedToken)
    } catch (error) {
      logger.error("Failed to unlike LinkedIn post:", error)
      return false
    }
  }

  async repost(postId: string): Promise<boolean> {
    this.ensureAuthenticated()

    try {
      // Use the interaction client to execute the repost
      const result = await this.interactionClient.executeReshare(postId)
      return true
    } catch (error) {
      logger.error("Failed to share LinkedIn post:", error)
      return false
    }
  }

  async unrepost(postId: string): Promise<boolean> {
    this.ensureAuthenticated()

    try {
      // TODO: Implement actual LinkedIn unshare functionality
      // LinkedIn doesn't have a simple API for removing reshares/reposts
      // The user would need to delete the reshare post they created
      logger.warn("LinkedIn unrepost not implemented - user must manually delete the reshare post")
      return true
    } catch (error) {
      logger.error("Failed to unshare LinkedIn post:", error)
      return false
    }
  }

  async replyToPost(postId: string, content: PostContent): Promise<PlatformPost> {
    this.ensureAuthenticated()

    try {
      // Use the interaction client to execute the reply
      logger.info(`Executing LinkedIn reply to post ${postId} with content ${content.text}`)
      const result = await this.interactionClient.executeComment(postId, content.text)

      // Return a PlatformPost representation of the comment
      return {
        id: result.id,
        text: result.text,
        authorId: `urn:li:person:${this.personSub}`,
        createdAt: result.createdAt,
        likes: 0,
        shares: 0,
        replies: 0,
        url: result.url || "",
        metadata: { platform: "linkedin", isComment: true, parentPostId: postId },
      }
    } catch (error) {
      logger.error("Failed to reply to LinkedIn post:", error)
      throw error
    }
  }

  async getPost(postId: string): Promise<PlatformPost | null> {
    this.ensureAuthenticated()

    try {
      // TODO: Implement actual LinkedIn post retrieval
      return null
    } catch (error) {
      logger.error("Failed to get LinkedIn post:", error)
      return null
    }
  }

  async getTimeline(options?: TimelineOptions): Promise<PlatformPost[]> {
    this.ensureAuthenticated()

    try {
      // TODO: Implement actual LinkedIn feed retrieval
      return []
    } catch (error) {
      logger.error("Failed to get LinkedIn timeline:", error)
      return []
    }
  }

  async getMentions(options?: TimelineOptions): Promise<PlatformPost[]> {
    this.ensureAuthenticated()

    try {
      // TODO: Implement actual LinkedIn mentions/notifications retrieval
      return []
    } catch (error) {
      logger.error("Failed to get LinkedIn mentions:", error)
      return []
    }
  }

  async searchPosts(options: SearchOptions): Promise<PlatformPost[]> {
    this.ensureAuthenticated()

    try {
      // TODO: Implement actual LinkedIn search functionality
      return []
    } catch (error) {
      logger.error("Failed to search LinkedIn posts:", error)
      return []
    }
  }

  async getUser(userId: string): Promise<PlatformUser | null> {
    this.ensureAuthenticated()

    try {
      // TODO: Implement actual LinkedIn profile retrieval
      return null
    } catch (error) {
      logger.error("Failed to get LinkedIn user:", error)
      return null
    }
  }

  async getCurrentUser(): Promise<PlatformUser | null> {
    this.ensureAuthenticated()

    try {
      // TODO: Implement actual current user profile retrieval
      return null
    } catch (error) {
      logger.error("Failed to get current LinkedIn user:", error)
      return null
    }
  }

  async start(): Promise<void> {
    logger.info("Starting LinkedIn client...")

    const authenticated = await this.authenticate()
    if (!authenticated) {
      throw new Error("Failed to authenticate LinkedIn client")
    }

    if (this.agentSettings.postBehavior !== "disabled") {
      await this.postClient.initialize(this.personSub)
      await this.postClient.start()
    }

    // Initialize and start interaction client if interaction behaviors are enabled
    if (
      this.agentSettings.reactionBehavior !== "disabled" ||
      this.agentSettings.replyBehavior !== "disabled"
    ) {
      await this.interactionClient.initialize(this.personSub)
      await this.interactionClient.start()
      logger.info("LinkedIn interaction client started")
    }

    logger.info("LinkedIn client started successfully")
  }

  async stop(): Promise<void> {
    logger.info("Stopping LinkedIn client...")

    // Stop the post client
    this.postClient.stop()

    // Stop the interaction client
    await this.interactionClient.stop()

    // Clear token expiration check
    if (this.tokenExpirationCheck) {
      clearInterval(this.tokenExpirationCheck)
      this.tokenExpirationCheck = null
    }

    this.isAuthenticated = false

    logger.info("LinkedIn client stopped")
  }

  async generateReplyVariations(
    actionId: string,
    existingContent: string,
  ): Promise<{ variations: any[] } | null> {
    this.ensureAuthenticated()
    return await this.interactionClient.generateReplyVariations(actionId, existingContent)
  }

  private ensureAuthenticated(): void {
    if (!this.isAuthenticated) {
      this.stop()
      logger.error(`LinkedIn client is not authenticated, shutting down agent:${this.agentData.id}`)
    }
  }
}
