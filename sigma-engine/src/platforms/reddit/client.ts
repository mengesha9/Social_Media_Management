import {
  actionsTable,
  agentsTable,
  db,
  desc,
  eq,
  InferSelectModel,
  oauthTokensTable,
  RedditActionData,
  RedditAgentSettings,
  RedditCommentData,
  RedditCredentialsOAuth,
  RedditDownvoteData,
  RedditPostData,
  RedditUpvoteData,
} from "@squib/db"
import logger from "@squib/logger"
import { RedditOAuthClient, RedditTokens } from "@squib/reddit-oauth"
import { NotificationService } from "../../services/notification-service"
import { FullRedditAgent } from "../../types/agent"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { PlatformClient } from "../PlatformClient"
import { RedditFetchClient } from "./fetch"
import { RedditInteractionClient } from "./interaction"
import { RedditPostClient } from "./post"

export class RedditClient extends PlatformClient {
  private rateLimitWindow: Map<string, number> = new Map()
  private credentials: RedditCredentialsOAuth
  private settings: RedditAgentSettings
  private agentData: FullRedditAgent
  private oauthClient!: RedditOAuthClient
  private fetchClient: RedditFetchClient
  private interactionClient: RedditInteractionClient
  private postClient!: RedditPostClient
  private proxyConfig: AgentProxyConfig
  private runtime?: any
  private notificationService: NotificationService

  constructor(
    agentData: FullRedditAgent,
    runtime?: any,
    proxyConfig?: AgentProxyConfig,
    databaseScheduler?: any,
  ) {
    super()
    this.agentData = agentData
    this.credentials = agentData.credentials.data as RedditCredentialsOAuth
    this.settings = agentData.settings.settings
    this.proxyConfig = proxyConfig || { enabled: false }
    this.runtime = runtime
    this.notificationService = new NotificationService()

    // OAuth client will be initialized in start() method
    this.fetchClient = new RedditFetchClient(agentData, runtime, this.proxyConfig)
    this.interactionClient = new RedditInteractionClient(
      agentData,
      runtime,
      this.fetchClient,
      this.proxyConfig,
    )
    // Post client will be created after OAuth client is initialized
  }

  async authenticate(): Promise<boolean> {
    try {
      // Check if OAuth client is initialized and tokens are valid
      if (!this.oauthClient) {
        return false
      }

      // Test authentication by making a simple API call
      const response = await this.oauthClient.makeRequest("/api/v1/me")
      return response.status === 200
    } catch (error) {
      logger.error("Reddit authentication check failed", {
        area: "reddit",
        event: "auth_check_failed",
        agentId: this.agentData.id,
        credentialsId: this.agentData.credentials.id,
        error: error instanceof Error ? error.message : String(error),
      })
      return false
    }
  }

  async isValid(): Promise<boolean> {
    try {
      // Check if credentials exist and OAuth client can be initialized
      if (!this.credentials?.oauthData?.accessToken) {
        return false
      }

      // Check if tokens are not expired
      const expiresAt = new Date(this.credentials.oauthData.expiresAt)
      if (expiresAt <= new Date()) {
        // Tokens might be expired but could be refreshed
        return !!this.credentials.oauthData.refreshToken
      }

      return true
    } catch (error) {
      logger.error("Reddit validity check failed", {
        area: "reddit",
        event: "validity_check_failed",
        agentId: this.agentData.id,
        credentialsId: this.agentData.credentials.id,
        error: error instanceof Error ? error.message : String(error),
      })
      return false
    }
  }

  /**
   * Initialize OAuth client with latest tokens from database
   */
  private async initializeOAuthClient(): Promise<void> {
    try {
      // Load latest tokens from database (single source of truth)
      const latestTokens = await db
        .select()
        .from(oauthTokensTable)
        .where(eq(oauthTokensTable.credentialsId, this.agentData.credentials.id))
        .orderBy(desc(oauthTokensTable.createdAt))
        .limit(1)

      if (latestTokens.length === 0) {
        throw new Error("No OAuth tokens found in database")
      }

      const tokens = latestTokens[0]

      // Update local credentials with latest tokens from database
      this.credentials.oauthData.accessToken = tokens.accessToken
      if (tokens.refreshToken) {
        this.credentials.oauthData.refreshToken = tokens.refreshToken
      }
      if (tokens.expiresAt) {
        this.credentials.oauthData.expiresAt = tokens.expiresAt
      }

      logger.info("Reddit OAuth credentials loaded from database", {
        area: "reddit",
        event: "oauth_loaded_latest_tokens",
        context: "RedditClient.initializeOAuthClient",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        credentialsId: this.agentData.credentials.id,
        redditUserId: this.credentials.userId,
        hasAccessToken: !!this.credentials.oauthData.accessToken,
        hasRefreshToken: !!this.credentials.oauthData.refreshToken,
        expiresAt: this.credentials.oauthData.expiresAt,
        isExpired: new Date(this.credentials.oauthData.expiresAt) <= new Date(),
        timestamp: new Date().toISOString(),
      })

      this.oauthClient = new RedditOAuthClient(
        this.credentials,
        process.env.REDDIT_CLIENT_SECRET!,
        this.agentData.credentials.id,
        async (refreshedTokens: RedditTokens) => {
          // Update tokens in database when refreshed
          await this.updateTokensInDatabase(refreshedTokens)
        },
        async (error: Error) => {
          // Handle OAuth authentication failures
          await this.handleOAuthFailure(error)
        },
      )

      // Initialize post client with OAuth client
      this.postClient = new RedditPostClient(
        this.agentData,
        this.oauthClient,
        this.runtime,
        this.proxyConfig,
      )
    } catch (error) {
      logger.error("Failed to initialize Reddit OAuth client", {
        area: "reddit",
        event: "oauth_client_init_failed",
        context: "RedditClient.initializeOAuthClient",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        credentialsId: this.agentData.credentials.id,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      })
      throw error
    }
  }

  /**
   * Update OAuth tokens in database when they are refreshed
   * ONLY updates oauthTokensTable - single source of truth
   */
  private async updateTokensInDatabase(tokens: RedditTokens): Promise<void> {
    const loggerCtx = {
      context: "RedditClient.updateTokensInDatabase",
      agentId: this.agentData.id,
      userId: this.agentData.userId,
      credentialsId: this.agentData.credentials.id,
    }

    const persistOnce = async () => {
      // Insert a new row to keep an append-only history for tokens
      await db.insert(oauthTokensTable).values({
        credentialsId: this.agentData.credentials.id,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        tokenType: "bearer",
        expiresAt: tokens.expiresAt,
        scope: tokens.scope,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    }

    // Small retry with jitter for race-safety
    const maxAttempts = 3
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        logger.info("Updating Reddit OAuth tokens in database", {
          area: "reddit",
          event: "oauth_refresh_persist_attempt",
          ...loggerCtx,
          hasAccessToken: !!tokens.accessToken,
          hasRefreshToken: !!tokens.refreshToken,
          newExpiresAt: tokens.expiresAt.toISOString(),
          attempt,
          timestamp: new Date().toISOString(),
        })

        await persistOnce()

        // Update local credentials after successful persistence
        this.credentials.oauthData = {
          ...this.credentials.oauthData,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresAt: tokens.expiresAt,
          scope: tokens.scope,
        }

        logger.info("Reddit OAuth tokens updated successfully", {
          area: "reddit",
          event: "oauth_refresh_persisted",
          ...loggerCtx,
          attempt,
          timestamp: new Date().toISOString(),
        })
        return
      } catch (error) {
        const backoffMs = Math.min(200, 50 * attempt) + Math.floor(Math.random() * 50)
        logger.error("Failed to update Reddit OAuth tokens in database", {
          area: "reddit",
          event: "oauth_refresh_persist_failed",
          ...loggerCtx,
          error: error instanceof Error ? error.message : String(error),
          attempt,
          backoffMs,
          timestamp: new Date().toISOString(),
        })
        if (attempt === maxAttempts) {
          throw error
        }
        await new Promise((r) => setTimeout(r, backoffMs))
      }
    }
  }

  /**
   * Handle OAuth authentication failures
   */
  private async handleOAuthFailure(error: Error): Promise<void> {
    logger.error("Reddit OAuth authentication failed", {
      area: "reddit",
      event: "oauth_failure",
      context: "RedditClient.handleOAuthFailure",
      agentId: this.agentData.id,
      userId: this.agentData.userId,
      credentialsId: this.agentData.credentials.id,
      error: error.message,
      timestamp: new Date().toISOString(),
    })

    // Update agent status to indicate authentication failure
    await db
      .update(agentsTable)
      .set({
        status: "stopped",
        statusReason: "Reddit authentication failed. Please reconnect your Reddit account.",
        lastActivity: new Date(),
      })
      .where(eq(agentsTable.id, this.agentData.id))

    if (this.agentData.userId) {
      try {
        const { sendReauthNotification } = await import("../../utils/sendReauthNotification")
        await sendReauthNotification(
          this.agentData.userId,
          this.agentData.id,
          "reddit",
          "reauth_needed",
          error.message,
        )
      } catch (emailError) {
        logger.error("Failed to send reauth notification email:", emailError)
      }
    } else {
      logger.warn("Cannot send reauth notification email: agent has no userId", {
        agentId: this.agentData.id,
      })
    }
  }

  async start(): Promise<void> {
    logger.info("Starting Reddit client", {
      area: "reddit",
      event: "engine_start",
      agentId: this.agentData.id,
      credentialsId: this.agentData.credentials.id,
      username: this.credentials.username,
      targetSubreddits: this.settings.targetSubreddits,
    })

    try {
      // Initialize OAuth client
      await this.initializeOAuthClient()

      // Create API client wrapper for fetch client
      const apiClient = new (await import("@squib/reddit-oauth")).RedditAPIClient(
        (endpoint: string, options?: RequestInit) =>
          this.oauthClient.makeRequest(endpoint, options),
      )

      // Set API client on fetch client
      this.fetchClient.setAPIClient(apiClient)

      // Set OAuth client on interaction client
      this.interactionClient.setOAuthClient(this.oauthClient)

      // Start fetch client for monitoring subreddits
      await this.fetchClient.start()

      // Start interaction client for engagement
      await this.interactionClient.start()

      // Start post client for creating content
      await this.postClient.start()

      logger.info("Reddit client started successfully", {
        area: "reddit",
        event: "engine_started",
        agentId: this.agentData.id,
      })
    } catch (error) {
      logger.error("Failed to start Reddit client", {
        area: "reddit",
        event: "engine_start_failed",
        agentId: this.agentData.id,
        credentialsId: this.agentData.credentials.id,
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  async stop(): Promise<void> {
    logger.info("Stopping Reddit client", {
      area: "reddit",
      event: "engine_stop",
      agentId: this.agentData.id,
    })

    try {
      await this.fetchClient.stop()
      await this.interactionClient.stop()
      await this.postClient.stop()

      logger.info("Reddit client stopped successfully", {
        area: "reddit",
        event: "engine_stopped",
        agentId: this.agentData.id,
      })
    } catch (error) {
      logger.error("Error stopping Reddit client", {
        area: "reddit",
        event: "engine_stop_failed",
        agentId: this.agentData.id,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  async post(action: InferSelectModel<typeof actionsTable>): Promise<any> {
    const actionData = action.data as RedditPostData

    if (!this.postClient) {
      throw new Error("Reddit post client not initialized")
    }

    logger.info("Executing Reddit post action", {
      agentId: this.agentData.id,
      actionId: action.id,
      subreddit: actionData.subreddit,
      title: actionData.title,
      postType: actionData.postType,
    })

    try {
      const result = await this.postClient.createPost(
        actionData.subreddit,
        actionData.title,
        actionData.content,
        actionData.url,
      )

      logger.info("Reddit post created successfully", {
        agentId: this.agentData.id,
        actionId: action.id,
        postId: result.json.data.id,
        subreddit: actionData.subreddit,
      })

      return result
    } catch (error) {
      logger.error("Failed to create Reddit post", {
        agentId: this.agentData.id,
        actionId: action.id,
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  async comment(action: InferSelectModel<typeof actionsTable>): Promise<any> {
    const actionData = action.data as RedditCommentData

    if (!this.interactionClient) {
      throw new Error("Reddit interaction client not initialized")
    }

    logger.info("Executing Reddit comment action", {
      agentId: this.agentData.id,
      actionId: action.id,
      parentId: actionData.parentId,
      subreddit: actionData.subreddit,
    })

    try {
      const result = await this.interactionClient.postComment(
        actionData.parentId,
        actionData.content,
      )

      logger.info("Reddit comment created successfully", {
        agentId: this.agentData.id,
        actionId: action.id,
        commentId: result.json.data.things[0].data.id,
      })

      return result
    } catch (error) {
      logger.error("Failed to create Reddit comment", {
        agentId: this.agentData.id,
        actionId: action.id,
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  async upvote(action: InferSelectModel<typeof actionsTable>): Promise<any> {
    const actionData = action.data as RedditUpvoteData

    if (!this.interactionClient) {
      throw new Error("Reddit interaction client not initialized")
    }

    logger.info("Executing Reddit upvote action", {
      agentId: this.agentData.id,
      actionId: action.id,
      targetId: actionData.targetId,
    })

    try {
      const result = await this.interactionClient.vote(actionData.targetId, 1)

      logger.info("Reddit upvote successful", {
        agentId: this.agentData.id,
        actionId: action.id,
        targetId: actionData.targetId,
      })

      return result
    } catch (error) {
      logger.error("Failed to upvote on Reddit", {
        agentId: this.agentData.id,
        actionId: action.id,
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  async downvote(action: InferSelectModel<typeof actionsTable>): Promise<any> {
    const actionData = action.data as RedditDownvoteData

    if (!this.interactionClient) {
      throw new Error("Reddit interaction client not initialized")
    }

    logger.info("Executing Reddit downvote action", {
      agentId: this.agentData.id,
      actionId: action.id,
      targetId: actionData.targetId,
    })

    try {
      const result = await this.interactionClient.vote(actionData.targetId, -1)

      logger.info("Reddit downvote successful", {
        agentId: this.agentData.id,
        actionId: action.id,
        targetId: actionData.targetId,
      })

      return result
    } catch (error) {
      logger.error("Failed to downvote on Reddit", {
        agentId: this.agentData.id,
        actionId: action.id,
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  /**
   * Approve and immediately execute an action
   * This matches the pattern used by Twitter and LinkedIn clients
   */
  async approveAction(action: InferSelectModel<typeof actionsTable>): Promise<void> {
    if (action.client !== "reddit") {
      throw new Error(
        "Action routed to incorrect client, this is reddit but action isn't for reddit",
      )
    }

    try {
      const updatedActionData = await this.executeApprovedAction(action)

      // Update action status to approved/executed with updated data (includes posted field)
      await db
        .update(actionsTable)
        .set({
          status: "approved",
          data: updatedActionData as any,
          updatedAt: new Date(),
        })
        .where(eq(actionsTable.id, action.id))

      logger.info("Reddit action approved and executed", {
        agentId: this.agentData.id,
        actionId: action.id,
        actionType: action.type,
      })
    } catch (error: any) {
      logger.error("Failed to execute approved Reddit action", {
        agentId: this.agentData.id,
        actionId: action.id,
        actionType: action.type,
        error: error instanceof Error ? error.message : String(error),
        errorCode: error.code,
      })

      // Check if error is a structured error with code property (FLAIR_REQUIRED, LINK_REQUIRED)
      let updatedData = action.data

      if (error.code === "FLAIR_REQUIRED" || error.code === "LINK_REQUIRED") {
        // This is a structured error from post.ts - enrich action data
        updatedData = {
          ...action.data,
          errorCode: error.code,
          errorMessage: error.userMessage,
          availableFlairs: error.availableFlairs || [],
          suggestedLinks: error.suggestedLinks || [],
          requiresUserInput: true,
        } as any

        logger.info("Saved structured error data for user retry", {
          agentId: this.agentData.id,
          actionId: action.id,
          errorCode: error.code,
          hasFlairs: !!error.availableFlairs?.length,
          hasSuggestedLinks: !!error.suggestedLinks?.length,
        })
      }

      // Mark action as failed with enriched data
      await db
        .update(actionsTable)
        .set({
          status: "failed",
          data: updatedData,
          updatedAt: new Date(),
        })
        .where(eq(actionsTable.id, action.id))

      throw error
    }
  }

  /**
   * Manually create a post (used for one-off posts from UI)
   */
  async manualCreatePost(
    context?: string,
    imageIds?: string[],
    analyzeImages?: boolean,
    subreddit?: string,
    ephemeralContext?: string,
    urlContext?: string,
  ): Promise<InferSelectModel<typeof actionsTable>> {
    try {
      // For Reddit, images are not supported for posting – ignore any provided images and analysis flags
      // Combine ephemeral context and URL context
      const combinedContext = [ephemeralContext, urlContext].filter(Boolean).join("\n\n")

      const generatedPost = await this.postClient.generatePost(
        context,
        [],
        false,
        subreddit,
        combinedContext || undefined,
      )

      // Create the action
      const [action] = await db
        .insert(actionsTable)
        .values({
          agentId: this.agentData.id,
          client: "reddit",
          type: "post",
          status: "pending",
          data: generatedPost,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning()

      if (this.notificationService.isEnabled()) {
        await this.notificationService.notifyActionCreated(action, this.agentData.id)
      }

      logger.info("Manual Reddit post created", {
        agentId: this.agentData.id,
        actionId: action.id,
        subreddit: generatedPost.subreddit,
        hasImages: false,
        userSelectedSubreddit: subreddit,
      })

      return action
    } catch (error) {
      logger.error("Failed to create manual Reddit post", {
        agentId: this.agentData.id,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      })
      throw error
    }
  }

  /**
   * Execute a single approved action
   * Returns updated action data with posted field for posts
   */
  private async executeApprovedAction(
    action: InferSelectModel<typeof actionsTable>,
  ): Promise<RedditActionData> {
    const actionData = action.data as RedditActionData
    const originalArticleMetadata = (actionData as any).articleMetadata

    logger.info("Executing approved Reddit action", {
      agentId: this.agentData.id,
      actionId: action.id,
      actionType: action.type,
      actionData,
      hasArticleMetadata: !!originalArticleMetadata,
    })

    switch (action.type) {
      case "comment":
        const commentData = actionData as RedditCommentData
        // Try multiple fields to find the parent fullname
        const parentFullname = commentData.parentId?.startsWith("t")
          ? commentData.parentId // Already a fullname
          : commentData.parentPost?.id
            ? `t3_${commentData.parentPost.id}`
            : `t3_${commentData.parentId}`

        const commentText = commentData.content || ""

        logger.info("Executing Reddit comment", {
          agentId: this.agentData.id,
          parentFullname,
          textLength: commentText.length,
        })

        const commentResult = await this.interactionClient.postComment(parentFullname, commentText)

        // Extract comment ID from result for auto-reply monitoring
        const commentDataRoot = commentResult?.json?.data?.things?.[0]?.data || {}
        const createdCommentId = commentDataRoot?.id

        if (createdCommentId) {
          return {
            ...commentData,
            posted: {
              id: createdCommentId,
            },
            articleMetadata: originalArticleMetadata,
          } as any
        }
        break

      case "post":
        const postData = actionData as RedditPostData

        logger.info("Executing Reddit post", {
          agentId: this.agentData.id,
          subreddit: postData.subreddit,
          title: postData.title,
          hasContent: !!postData.content,
          hasUrl: !!postData.url,
        })

        // Choose content: honor selected variation if present; otherwise use content text/string
        let chosenContent: string | undefined
        const selectedIndex = (postData as any).selectedIndex ?? 0
        const variations = (postData as any).variations as Array<{ content: string }> | undefined
        if (variations && variations[selectedIndex] && variations[selectedIndex].content) {
          chosenContent = variations[selectedIndex].content
        } else if (typeof (postData as any).content === "string") {
          chosenContent = (postData as any).content
        } else if ((postData as any).content?.text) {
          chosenContent = (postData as any).content.text
        }

        // Extract imageIds if present
        const imageIds = (postData as any).imageIds as string[] | undefined

        // Prepare, refine, and create the post; include flair selection when available
        // prepareAndCreatePost will throw structured errors for user-actionable failures (flair, link)
        // or throw generic errors for other failures
        const postResult = await this.postClient.createPostWithRefinement({
          subreddit: postData.subreddit,
          title: postData.title,
          content: chosenContent,
          url: postData.url,
          flairId: (postData as any).flairId,
          flairText: (postData as any).flairText,
          imageIds: imageIds,
        })

        // If we get here, post succeeded - extract result data
        const postDataRoot = postResult?.json?.data || postResult?.data || {}
        const createdPostName: string | undefined = postDataRoot?.name || postDataRoot?.id
        const createdPostUrl: string | undefined = postDataRoot?.url || postResult?.url

        // Extract just the post ID without the t3_ prefix for auto-reply monitoring
        const createdPostId = createdPostName?.startsWith("t3_")
          ? createdPostName.substring(3)
          : createdPostName

        logger.info("Reddit post created successfully", {
          agentId: this.agentData.id,
          subreddit: postData.subreddit,
          title: postData.title,
          postId: createdPostId,
          postName: createdPostName,
          url: createdPostUrl,
        })

        // Increment post counter after successful approval
        this.postClient.incrementPostCounter()

        return {
          ...postData,
          posted: {
            id: createdPostId,
            name: createdPostName,
            url: createdPostUrl,
          },
          articleMetadata: originalArticleMetadata,
        } as any

      case "upvote":
        const upvoteData = actionData as RedditUpvoteData
        // Try multiple fields to find the target fullname
        const upvoteFullname = upvoteData.targetId?.startsWith("t")
          ? upvoteData.targetId
          : upvoteData.targetType === "comment"
            ? upvoteData.targetComment?.id
              ? `t1_${upvoteData.targetComment.id}`
              : `t1_${upvoteData.targetId}`
            : upvoteData.targetPost?.id
              ? `t3_${upvoteData.targetPost.id}`
              : `t3_${upvoteData.targetId}`

        logger.info("Executing Reddit upvote", {
          agentId: this.agentData.id,
          targetFullname: upvoteFullname,
          direction: 1,
        })

        await this.interactionClient.vote(upvoteFullname, 1)
        break

      case "downvote":
        const downvoteData = actionData as RedditDownvoteData
        // Try multiple fields to find the target fullname
        const downvoteFullname = downvoteData.targetId?.startsWith("t")
          ? downvoteData.targetId
          : downvoteData.targetType === "comment"
            ? downvoteData.targetComment?.id
              ? `t1_${downvoteData.targetComment.id}`
              : `t1_${downvoteData.targetId}`
            : downvoteData.targetPost?.id
              ? `t3_${downvoteData.targetPost.id}`
              : `t3_${downvoteData.targetId}`

        logger.info("Executing Reddit downvote", {
          agentId: this.agentData.id,
          targetFullname: downvoteFullname,
          direction: -1,
        })

        await this.interactionClient.vote(downvoteFullname, -1)
        break

      default:
        throw new Error(`Unsupported Reddit action type: ${action.type}`)
    }

    // Return unchanged action data for non-post/comment actions
    return actionData
  }
}
