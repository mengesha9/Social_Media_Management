import type { LinkedInSuccessData, TwitterSuccessData } from "@squib/db"
import {
  actionsTable,
  and,
  db,
  eq,
  incomingRepliesTable,
  isNotNull,
  or,
  type InferSelectModel,
} from "@squib/db"
import logger from "@squib/logger"
import type { RedditComment } from "@squib/reddit-oauth"

export class ReplyMonitoringService {
  /**
   * Monitor Twitter for replies to agent posts/replies
   */
  async monitorTwitterReplies(agentId: string, twitterOAuthClient: any): Promise<void> {
    try {
      logger.info(`[AutoReply] Fetching posted Twitter actions for agent ${agentId}`)

      // Get all approved Twitter actions with posted data
      const postedActions = await db
        .select()
        .from(actionsTable)
        .where(
          and(
            eq(actionsTable.agentId, agentId),
            eq(actionsTable.client, "twitter"),
            or(eq(actionsTable.type, "post"), eq(actionsTable.type, "reply")),
            eq(actionsTable.status, "approved"),
            isNotNull(actionsTable.data),
          ),
        )

      logger.info(
        `[AutoReply] Found ${postedActions.length} posted Twitter actions for agent ${agentId}`,
      )

      let totalRepliesFetched = 0
      let newRepliesStored = 0

      for (const action of postedActions) {
        const actionData = action.data as any
        const successData = actionData.posted as TwitterSuccessData | undefined

        if (!successData?.tweetId) {
          logger.debug(`[AutoReply] Skipping action ${action.id} - no tweetId in posted data`)
          continue
        }

        logger.info(`[AutoReply] Checking for replies to tweet ${successData.tweetId}`)

        // Fetch replies from Twitter
        const replies = await this.fetchTwitterReplies(successData.tweetId, twitterOAuthClient)
        totalRepliesFetched += replies.length

        logger.info(`[AutoReply] Found ${replies.length} replies to tweet ${successData.tweetId}`)

        // Store new replies
        for (const reply of replies) {
          const stored = await this.storeIncomingReply({
            agentId,
            platform: "twitter",
            platformReplyId: reply.id,
            authorUsername: reply.author_username,
            authorId: reply.author_id,
            replyContent: reply.text,
            parentPlatformId: successData.tweetId,
            parentActionId: action.id,
            conversationDepth: this.calculateDepth(action),
          })
          if (stored) newRepliesStored++
        }
      }

      logger.info(
        `[AutoReply] Twitter monitoring complete: ${totalRepliesFetched} total replies found, ${newRepliesStored} new replies stored`,
      )
    } catch (error) {
      logger.error(`[AutoReply] Error monitoring Twitter replies for agent ${agentId}:`, error)
    }
  }

  /**
   * Monitor LinkedIn for comments on agent posts
   */
  async monitorLinkedInReplies(agentId: string, linkedinClient: any): Promise<void> {
    try {
      // Get all approved LinkedIn actions with posted data
      const postedActions = await db
        .select()
        .from(actionsTable)
        .where(
          and(
            eq(actionsTable.agentId, agentId),
            eq(actionsTable.client, "linkedin"),
            or(eq(actionsTable.type, "post"), eq(actionsTable.type, "reply")),
            eq(actionsTable.status, "approved"),
            isNotNull(actionsTable.data),
          ),
        )

      logger.info(`Found ${postedActions.length} posted LinkedIn actions for agent ${agentId}`)

      for (const action of postedActions) {
        const actionData = action.data as any
        const successData = actionData.posted as LinkedInSuccessData | undefined

        if (!successData?.id) continue

        // Fetch comments from LinkedIn
        const comments = await this.fetchLinkedInComments(successData.id, linkedinClient)

        // Store new comments
        for (const comment of comments) {
          await this.storeIncomingReply({
            agentId,
            platform: "linkedin",
            platformReplyId: comment.id,
            authorUsername: comment.author_name,
            authorId: comment.author_id,
            replyContent: comment.text,
            parentPlatformId: successData.id,
            parentActionId: action.id,
            conversationDepth: this.calculateDepth(action),
          })
        }
      }
    } catch (error) {
      logger.error(`Error monitoring LinkedIn replies for agent ${agentId}:`, error)
    }
  }

  /**
   * Fetch replies to a tweet using Twitter API v2
   */
  private async fetchTwitterReplies(
    tweetId: string,
    twitterOAuthClient: any,
  ): Promise<Array<{ id: string; author_id: string; author_username: string; text: string }>> {
    try {
      // Use Twitter API v2 search with conversation_id
      const url = `https://api.twitter.com/2/tweets/search/recent?query=conversation_id:${tweetId}&tweet.fields=author_id&expansions=author_id&user.fields=username`

      logger.info(`Fetching Twitter replies for tweet ${tweetId}`)

      const { response, data } = await twitterOAuthClient.makeAuthenticatedRequest(url, {
        method: "GET",
      })

      logger.info(
        `Twitter API response status: ${response.status}, has data: ${!!data?.data}, tweet count: ${data?.data?.length || 0}`,
      )

      if (!response.ok) {
        if (response.status === 429) {
          logger.error(
            `[AutoReply] Twitter API rate limit hit for tweet ${tweetId}. Will retry in next polling cycle.`,
          )
        } else {
          logger.warn(`[AutoReply] Twitter API error ${response.status} for tweet ${tweetId}`)
        }
        return []
      }

      if (!data?.data) {
        logger.warn(`No replies found for tweet ${tweetId}`)
        return []
      }

      const tweets = data.data
      const users = data.includes?.users || []

      logger.info(`Found ${tweets.length} tweets in conversation ${tweetId}`)

      // Map tweets with author info
      return tweets.map((tweet: any) => {
        const author = users.find((u: any) => u.id === tweet.author_id)
        return {
          id: tweet.id,
          author_id: tweet.author_id,
          author_username: author?.username || "unknown",
          text: tweet.text,
        }
      })
    } catch (error) {
      logger.error(`Error fetching Twitter replies for tweet ${tweetId}:`, error)
      return []
    }
  }

  /**
   * Fetch comments on a LinkedIn post
   */
  private async fetchLinkedInComments(
    postId: string,
    linkedinClient: any,
  ): Promise<Array<{ id: string; author_id: string; author_name: string; text: string }>> {
    try {
      // LinkedIn API endpoint for comments
      const response = await linkedinClient.get(
        `https://api.linkedin.com/v2/socialActions/${postId}/comments`,
      )

      if (!response?.elements) return []

      return response.elements.map((comment: any) => ({
        id: comment.id,
        author_id: comment.actor,
        author_name: comment.actorName || "unknown",
        text: comment.message?.text || "",
      }))
    } catch (error) {
      logger.error(`Error fetching LinkedIn comments for post ${postId}:`, error)
      return []
    }
  }

  /**
   * Monitor Reddit for comments on agent posts/comments
   */
  async monitorRedditComments(agentId: string, redditOAuthClient: any): Promise<void> {
    try {
      logger.info(`[AutoReply] Fetching posted Reddit actions for agent ${agentId}`)

      // Get all approved Reddit actions with posted data
      const postedActions = await db
        .select()
        .from(actionsTable)
        .where(
          and(
            eq(actionsTable.agentId, agentId),
            eq(actionsTable.client, "reddit"),
            or(eq(actionsTable.type, "post"), eq(actionsTable.type, "comment")),
            eq(actionsTable.status, "approved"),
            isNotNull(actionsTable.data),
          ),
        )

      logger.info(
        `[AutoReply] Found ${postedActions.length} posted Reddit actions for agent ${agentId}`,
      )

      let totalCommentsFetched = 0
      let newCommentsStored = 0

      // Build a map of posted comment IDs to action IDs for matching replies
      const commentIdToActionId = new Map<string, string>()
      for (const action of postedActions) {
        const actionData = action.data as any
        if (action.type === "comment" && actionData.posted?.id) {
          commentIdToActionId.set(actionData.posted.id, action.id)
        }
      }

      for (const action of postedActions) {
        const actionData = action.data as any

        // For Reddit posts, we need the post ID and subreddit
        // For Reddit comments, we skip individual comment checking since we fetch all comments from the root post
        if (action.type === "comment") {
          continue // Comments are checked as part of the root post's comment tree
        }

        const postId = actionData.posted?.id
        const subreddit = actionData.subreddit

        if (!postId || !subreddit) {
          logger.debug(`[AutoReply] Skipping action ${action.id} - no post ID or subreddit`)
          continue
        }

        logger.info(`[AutoReply] Checking for comments on Reddit post ${postId} in r/${subreddit}`)

        // Fetch all comments (including nested replies) from Reddit
        const comments = await this.fetchRedditComments(postId, subreddit, redditOAuthClient)
        totalCommentsFetched += comments.length

        logger.info(`[AutoReply] Found ${comments.length} comments on Reddit post ${postId}`)

        // Store new comments, matching each comment to its parent action
        for (const comment of comments) {
          // Determine the parent action based on what the comment is replying to
          let parentActionId = action.id // Default to the post action
          let parentPlatformId = postId

          // Check if this comment is replying to one of our comments
          // Reddit parentId format: "t1_commentid" or "t3_postid"
          if (comment.parentId) {
            const parentIdStripped = comment.parentId.replace(/^t[13]_/, "") // Remove t1_ or t3_ prefix
            if (commentIdToActionId.has(parentIdStripped)) {
              // This comment is replying to one of our comments!
              parentActionId = commentIdToActionId.get(parentIdStripped)!
              parentPlatformId = parentIdStripped
              logger.debug(
                `[AutoReply] Comment ${comment.id} is replying to our comment ${parentIdStripped}`,
              )
            }
          }

          const stored = await this.storeIncomingReply({
            agentId,
            platform: "reddit",
            platformReplyId: comment.id,
            authorUsername: comment.author,
            authorId: comment.author, // Reddit uses username as ID
            replyContent: comment.body,
            parentPlatformId: parentPlatformId,
            parentActionId: parentActionId,
            conversationDepth: this.calculateDepth(action),
          })
          if (stored) newCommentsStored++
        }
      }

      logger.info(
        `[AutoReply] Reddit monitoring complete: ${totalCommentsFetched} total comments found, ${newCommentsStored} new comments stored`,
      )
    } catch (error) {
      logger.error(`[AutoReply] Error monitoring Reddit comments for agent ${agentId}:`, error)
    }
  }

  /**
   * Fetch comments on a Reddit post
   */
  private async fetchRedditComments(
    postId: string,
    subreddit: string,
    redditOAuthClient: any,
  ): Promise<RedditComment[]> {
    try {
      logger.info(`Fetching Reddit comments for post ${postId} in r/${subreddit}`)

      const comments = await redditOAuthClient.getPostComments(subreddit, postId, 100)

      logger.info(`Reddit API returned ${comments.length} comments for post ${postId}`)

      return comments
    } catch (error) {
      logger.error(`Error fetching Reddit comments for post ${postId}:`, error)
      return []
    }
  }

  /**
   * Store incoming reply in database (skip if already exists)
   * @returns true if reply was stored, false if it already existed
   */
  private async storeIncomingReply(data: {
    agentId: string
    platform: string
    platformReplyId: string
    authorUsername: string
    authorId: string
    replyContent: string
    parentPlatformId: string
    parentActionId: string
    conversationDepth: number
  }): Promise<boolean> {
    try {
      // Check if reply already exists
      const existing = await db.query.incomingRepliesTable.findFirst({
        where: eq(incomingRepliesTable.platformReplyId, data.platformReplyId),
      })

      if (existing) {
        logger.debug(`[AutoReply] Reply ${data.platformReplyId} already exists, skipping`)
        return false
      }

      // Insert new reply
      await db.insert(incomingRepliesTable).values({
        agentId: data.agentId,
        platform: data.platform,
        platformReplyId: data.platformReplyId,
        authorUsername: data.authorUsername,
        authorId: data.authorId,
        replyContent: data.replyContent,
        parentPlatformId: data.parentPlatformId,
        parentActionId: data.parentActionId,
        conversationDepth: data.conversationDepth,
      })

      logger.info(
        `[AutoReply] ✓ Stored new reply ${data.platformReplyId} from @${data.authorUsername}: "${data.replyContent.substring(0, 50)}..."`,
      )
      return true
    } catch (error) {
      logger.error(`[AutoReply] Error storing incoming reply:`, error)
      return false
    }
  }

  /**
   * Calculate conversation depth (1 = direct reply to post, 2+ = nested)
   */
  private calculateDepth(action: InferSelectModel<typeof actionsTable>): number {
    if (action.type === "reply") {
      // If this is a reply, it's at least depth 2
      // TODO: Could track depth in action data for more accuracy
      return 2
    }
    return 1
  }
}
