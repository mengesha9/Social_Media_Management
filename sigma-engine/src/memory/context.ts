import { PlatformMemoryContext } from "./types"

export interface ContextScope {
  contextId: string
  contextType: string
  platform: string
  metadata: Record<string, any>
}

export class ContextManager {
  /**
   * Create a context for a Twitter thread
   */
  static createTwitterThreadContext(
    threadId: string,
    metadata?: Record<string, any>
  ): ContextScope {
    return {
      contextId: threadId,
      contextType: "thread",
      platform: "twitter",
      metadata: {
        platform: "twitter",
        threadId,
        ...metadata,
      },
    }
  }

  /**
   * Create a context for a LinkedIn conversation
   */
  static createLinkedinConversationContext(
    conversationId: string,
    metadata?: Record<string, any>
  ): ContextScope {
    return {
      contextId: conversationId,
      contextType: "conversation",
      platform: "linkedin",
      metadata: {
        platform: "linkedin",
        conversationId,
        ...metadata,
      },
    }
  }

  /**
   * Create a context for a user interaction across platforms
   */
  static createUserInteractionContext(
    userId: string,
    platform: string,
    metadata?: Record<string, any>
  ): ContextScope {
    return {
      contextId: `user_${userId}_${platform}`,
      contextType: "user_interaction",
      platform,
      metadata: {
        platform,
        userId,
        interactionType: "ongoing",
        ...metadata,
      },
    }
  }

  /**
   * Create a context for a post chain (original post + replies)
   */
  static createPostChainContext(
    originalPostId: string,
    platform: string,
    metadata?: Record<string, any>
  ): ContextScope {
    return {
      contextId: `post_chain_${originalPostId}`,
      contextType: "post_chain",
      platform,
      metadata: {
        platform,
        originalPostId,
        chainType: "replies",
        ...metadata,
      },
    }
  }

  /**
   * Create a context for a topic-based conversation
   */
  static createTopicContext(
    topic: string,
    platform: string,
    metadata?: Record<string, any>
  ): ContextScope {
    const topicSlug = topic.toLowerCase().replace(/[^a-z0-9]/g, "_")
    return {
      contextId: `topic_${topicSlug}_${platform}`,
      contextType: "topic",
      platform,
      metadata: {
        platform,
        topic,
        topicSlug,
        ...metadata,
      },
    }
  }

  /**
   * Create a context for an event (like a live tweet session, LinkedIn live post)
   */
  static createEventContext(
    eventId: string,
    platform: string,
    metadata?: Record<string, any>
  ): ContextScope {
    return {
      contextId: `event_${eventId}`,
      contextType: "event",
      platform,
      metadata: {
        platform,
        eventId,
        eventType: "live_session",
        ...metadata,
      },
    }
  }

  /**
   * Create a Discord channel context
   */
  static createDiscordChannelContext(
    channelId: string,
    serverId?: string,
    metadata?: Record<string, any>
  ): ContextScope {
    return {
      contextId: `discord_${channelId}`,
      contextType: "conversation",
      platform: "discord",
      metadata: {
        platform: "discord",
        channelId,
        serverId,
        ...metadata,
      },
    }
  }

  /**
   * Create a Slack channel context
   */
  static createSlackChannelContext(
    channelId: string,
    workspaceId?: string,
    metadata?: Record<string, any>
  ): ContextScope {
    return {
      contextId: `slack_${channelId}`,
      contextType: "conversation",
      platform: "slack",
      metadata: {
        platform: "slack",
        channelId,
        workspaceId,
        ...metadata,
      },
    }
  }

  /**
   * Extract context from platform-specific post data
   */
  static extractContextFromPost(
    platform: string,
    postData: {
      id: string
      authorId?: string
      threadId?: string
      conversationId?: string
      channelId?: string
      serverId?: string
      parentId?: string
      isReply?: boolean
      metadata?: Record<string, any>
    }
  ): ContextScope {
    switch (platform) {
      case "twitter":
        if (postData.threadId) {
          return this.createTwitterThreadContext(postData.threadId, {
            originalPostId: postData.id,
            authorId: postData.authorId,
            isReply: postData.isReply,
            ...postData.metadata,
          })
        } else if (postData.parentId) {
          return this.createPostChainContext(postData.parentId, platform, {
            replyToId: postData.parentId,
            authorId: postData.authorId,
            ...postData.metadata,
          })
        } else if (postData.authorId) {
          return this.createUserInteractionContext(
            postData.authorId,
            platform,
            {
              postId: postData.id,
              ...postData.metadata,
            }
          )
        }
        break

      case "linkedin":
        if (postData.conversationId) {
          return this.createLinkedinConversationContext(
            postData.conversationId,
            {
              postId: postData.id,
              authorId: postData.authorId,
              ...postData.metadata,
            }
          )
        } else if (postData.parentId) {
          return this.createPostChainContext(postData.parentId, platform, {
            replyToId: postData.parentId,
            authorId: postData.authorId,
            ...postData.metadata,
          })
        } else if (postData.authorId) {
          return this.createUserInteractionContext(
            postData.authorId,
            platform,
            {
              postId: postData.id,
              ...postData.metadata,
            }
          )
        }
        break

      case "discord":
        if (postData.channelId) {
          return this.createDiscordChannelContext(
            postData.channelId,
            postData.serverId,
            {
              messageId: postData.id,
              authorId: postData.authorId,
              ...postData.metadata,
            }
          )
        }
        break

      case "slack":
        if (postData.channelId) {
          return this.createSlackChannelContext(
            postData.channelId,
            postData.serverId,
            {
              messageId: postData.id,
              authorId: postData.authorId,
              ...postData.metadata,
            }
          )
        }
        break
    }

    // Fallback to user interaction context
    return this.createUserInteractionContext(
      postData.authorId || "unknown",
      platform,
      {
        postId: postData.id,
        fallback: true,
        ...postData.metadata,
      }
    )
  }

  /**
   * Get context hierarchy for better memory retrieval
   */
  static getContextHierarchy(context: ContextScope): string[] {
    const hierarchy = [context.contextId]

    // Add broader context levels
    switch (context.contextType) {
      case "thread":
        // Thread -> User -> Platform
        if (context.metadata.authorId) {
          hierarchy.push(
            `user_${context.metadata.authorId}_${context.platform}`
          )
        }
        hierarchy.push(`platform_${context.platform}`)
        break

      case "conversation":
        // Conversation -> Channel -> Server -> Platform
        if (context.metadata.channelId) {
          hierarchy.push(`channel_${context.metadata.channelId}`)
        }
        if (context.metadata.serverId) {
          hierarchy.push(`server_${context.metadata.serverId}`)
        }
        hierarchy.push(`platform_${context.platform}`)
        break

      case "user_interaction":
        // User -> Platform
        hierarchy.push(`platform_${context.platform}`)
        break

      case "post_chain":
        // Post chain -> Original post -> User -> Platform
        if (context.metadata.originalPostId) {
          hierarchy.push(`post_${context.metadata.originalPostId}`)
        }
        if (context.metadata.authorId) {
          hierarchy.push(
            `user_${context.metadata.authorId}_${context.platform}`
          )
        }
        hierarchy.push(`platform_${context.platform}`)
        break

      case "topic":
        // Topic -> Platform
        hierarchy.push(`platform_${context.platform}`)
        break

      case "event":
        // Event -> Platform
        hierarchy.push(`platform_${context.platform}`)
        break
    }

    return hierarchy
  }

  /**
   * Merge contexts when multiple contexts apply to the same memory
   */
  static mergeContexts(contexts: ContextScope[]): ContextScope {
    if (contexts.length === 0) {
      throw new Error("Cannot merge empty contexts array")
    }

    if (contexts.length === 1) {
      return contexts[0]
    }

    // Use the most specific context as the base
    const primary = contexts.reduce((most, current) => {
      const mostHierarchy = this.getContextHierarchy(most)
      const currentHierarchy = this.getContextHierarchy(current)
      return currentHierarchy.length > mostHierarchy.length ? current : most
    })

    // Merge metadata from all contexts
    const mergedMetadata: Record<string, any> = contexts.reduce(
      (merged, context) => ({
        ...merged,
        ...context.metadata,
      }),
      {}
    )

    // Add information about merged contexts
    mergedMetadata.mergedContexts = contexts.map((c) => ({
      contextId: c.contextId,
      contextType: c.contextType,
      platform: c.platform,
    }))

    return {
      ...primary,
      metadata: mergedMetadata,
    }
  }

  /**
   * Check if two contexts are related (share hierarchy levels)
   */
  static areContextsRelated(
    context1: ContextScope,
    context2: ContextScope
  ): boolean {
    const hierarchy1 = this.getContextHierarchy(context1)
    const hierarchy2 = this.getContextHierarchy(context2)

    // Check if there's any overlap in hierarchy
    return hierarchy1.some((level) => hierarchy2.includes(level))
  }

  /**
   * Get similarity score between two contexts (0-1, higher = more similar)
   */
  static getContextSimilarity(
    context1: ContextScope,
    context2: ContextScope
  ): number {
    if (context1.contextId === context2.contextId) return 1.0

    const hierarchy1 = this.getContextHierarchy(context1)
    const hierarchy2 = this.getContextHierarchy(context2)

    const intersection = hierarchy1.filter((level) =>
      hierarchy2.includes(level)
    )
    const union = [...new Set([...hierarchy1, ...hierarchy2])]

    return intersection.length / union.length
  }

  /**
   * Create platform memory context for embedding generation
   */
  static toPlatformMemoryContext(context: ContextScope): PlatformMemoryContext {
    return {
      platform: context.platform as
        | "twitter"
        | "linkedin"
        | "discord"
        | "slack",
      threadId: context.metadata.threadId,
      conversationId: context.metadata.conversationId,
      channelId: context.metadata.channelId,
      serverId: context.metadata.serverId,
      userId: context.metadata.userId || context.metadata.authorId,
      username: context.metadata.username,
      isReply: context.metadata.isReply,
      isRepost: context.metadata.isRepost,
      isMention: context.metadata.isMention,
      tags: context.metadata.tags,
      topics: context.metadata.topics,
      sentiment: context.metadata.sentiment,
      timeOfDay: context.metadata.timeOfDay,
      dayOfWeek: context.metadata.dayOfWeek,
      metadata: context.metadata,
    }
  }
}
