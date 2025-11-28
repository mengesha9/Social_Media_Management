import {
  db,
  eq,
  incomingRepliesTable,
  actionsTable,
  type InferSelectModel,
} from "@squib/db"
import logger from "@squib/logger"
import callLLM from "@squib/llm"
import { z } from "zod"
import type { TwitterReplyData } from "@squib/db"
import getAgentById from "../utils/getAgentById"

export class AutoResponseService {
  /**
   * Generate auto-response for an incoming reply
   * Respects agent's replyBehavior setting (auto/approval/disabled)
   */
  async generateAutoResponse(
    incomingReply: InferSelectModel<typeof incomingRepliesTable>
  ): Promise<string | null> {
    try {
      // 1. Get agent and character data
      const agent = await getAgentById(incomingReply.agentId)

      if (!agent || !agent.character) {
        logger.error(`Agent or character not found for ${incomingReply.agentId}`)
        return null
      }

      // 2. Check agent's replyBehavior setting
      const replyBehavior = (agent.settings?.settings as any)?.replyBehavior || "approval"

      if (replyBehavior === "disabled") {
        logger.info(`Reply behavior disabled for agent ${agent.name}, skipping`)
        return null
      }

      // 3. Get parent action context
      const parentAction = incomingReply.parentActionId
        ? (await db.query.actionsTable.findFirst({
            where: eq(actionsTable.id, incomingReply.parentActionId),
          })) ?? null
        : null

      // 4. Build conversation context
      const conversationContext = this.buildConversationContext(incomingReply, parentAction)

      // 5. Generate response using LLM
      const responsePrompt = this.buildAutoReplyPrompt({
        character: agent.character,
        incomingReply,
        conversationContext,
        parentAction,
      })

      const responseSchema = z.object({
        reply: z.string(),
        tone: z.string(),
        shouldPost: z.boolean(),
      })

      const response = await callLLM<z.infer<typeof responseSchema>>(responsePrompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        maxTokens: 500,
        maxTimeout: 30000,
        zodSchema: responseSchema,
      })

      // Add mention if not already present (platform-specific format)
      let replyWithMention = response?.reply || ""
      if (response) {
        if (incomingReply.platform === "reddit") {
          // Reddit uses u/username format
          if (!replyWithMention.startsWith(`u/${incomingReply.authorUsername}`)) {
            replyWithMention = `u/${incomingReply.authorUsername} ${replyWithMention}`
          }
        } else {
          // Twitter and LinkedIn use @username format
          if (!replyWithMention.startsWith(`@${incomingReply.authorUsername}`)) {
            replyWithMention = `@${incomingReply.authorUsername} ${replyWithMention}`
          }
        }
      }

      if (!response || !response.shouldPost) {
        logger.info(`LLM decided not to post response for reply ${incomingReply.platformReplyId}`)
        await this.markAsProcessedWithoutResponse(incomingReply.id)
        return null
      }

      // 6. Create reply action (auto-approved if replyBehavior is "auto")
      const actionId = await this.createReplyAction({
        agentId: incomingReply.agentId,
        platform: incomingReply.platform,
        replyContent: replyWithMention,
        replyingToPlatformId: incomingReply.platformReplyId,
        incomingReplyId: incomingReply.id,
        autoApprove: replyBehavior === "auto",
        incomingReply,
      })

      // 7. Mark incoming reply as processed
      await db
        .update(incomingRepliesTable)
        .set({
          processed: true,
          responseGenerated: true,
          responseActionId: actionId,
          processedAt: new Date(),
        })
        .where(eq(incomingRepliesTable.id, incomingReply.id))

      logger.info(
        `Generated auto-response (${replyBehavior === "auto" ? "auto-approved" : "pending approval"}) for reply ${incomingReply.platformReplyId}`
      )

      return actionId
    } catch (error) {
      logger.error(`Error generating auto-response:`, error)
      return null
    }
  }

  /**
   * Build conversation context string
   */
  private buildConversationContext(
    incomingReply: InferSelectModel<typeof incomingRepliesTable>,
    parentAction: InferSelectModel<typeof actionsTable> | null
  ): string {
    if (!parentAction) {
      return `User @${incomingReply.authorUsername} replied to your content.`
    }

    const parentData = parentAction.data as any
    const parentContent =
      parentAction.type === "post"
        ? parentData.content?.text || ""
        : parentData.content || ""

    return `Your ${parentAction.type}:
"${parentContent}"

User @${incomingReply.authorUsername} replied:
"${incomingReply.replyContent}"`
  }

  /**
   * Build auto-reply prompt
   */
  private buildAutoReplyPrompt(params: {
    character: any
    incomingReply: InferSelectModel<typeof incomingRepliesTable>
    conversationContext: string
    parentAction: InferSelectModel<typeof actionsTable> | null
  }): string {
    const { character, incomingReply, conversationContext } = params

    return `You are ${character.name}.

${character.bio.slice(0, 3).join("\n")}

PERSONALITY TRAITS:
${character.adjectives.slice(0, 5).join(", ")}

CONVERSATION:
${conversationContext}

Generate a response that:
1. Maintains your personality and voice
2. Is contextually appropriate and adds value
3. Continues the conversation naturally
4. Respects length: ${character.replyLengthConstraints?.min || 60}-${character.replyLengthConstraints?.max || 280} characters

IMPORTANT:
- If the reply is spam, promotional, or not worth responding to, set shouldPost to false
- Keep responses concise and engaging
- Match the tone of the conversation

Respond with JSON only:`
  }

  /**
   * Create reply action in database
   */
  private async createReplyAction(params: {
    agentId: string
    platform: string
    replyContent: string
    replyingToPlatformId: string
    incomingReplyId: string
    autoApprove: boolean
    incomingReply: InferSelectModel<typeof incomingRepliesTable>
  }): Promise<string> {
    // Reddit uses "comment" type instead of "reply"
    if (params.platform === "reddit") {
      return this.createRedditCommentAction(params)
    }

    // Twitter and LinkedIn use "reply" type
    const [action] = await db
      .insert(actionsTable)
      .values({
        agentId: params.agentId,
        client: params.platform as "twitter" | "linkedin",
        type: "reply",
        status: params.autoApprove ? "approved" : "pending",
        data: {
          client: params.platform as "twitter" | "linkedin",
          type: "reply",
          selectedIndex: 0,
          content: params.replyContent,
          replyingTo: {
            id: params.replyingToPlatformId,
            text: params.incomingReply.replyContent,
            username: params.incomingReply.authorUsername,
            author: {
              username: params.incomingReply.authorUsername,
              name: params.incomingReply.authorUsername
            },
            hashtags: [],
            mentions: [params.incomingReply.authorUsername],
            photos: [],
            videos: [],
            urls: [],
          },
          variations: [{ text: params.replyContent }],
          mention: `@${params.incomingReply.authorUsername}`,
        } as any,
      })
      .returning()

    return action.id
  }

  /**
   * Create Reddit comment action in database
   */
  private async createRedditCommentAction(params: {
    agentId: string
    platform: string
    replyContent: string
    replyingToPlatformId: string
    incomingReplyId: string
    autoApprove: boolean
    incomingReply: InferSelectModel<typeof incomingRepliesTable>
  }): Promise<string> {
    // For Reddit, we need the subreddit from the parent action
    const parentAction = params.incomingReply.parentActionId
      ? await db.query.actionsTable.findFirst({
          where: eq(actionsTable.id, params.incomingReply.parentActionId),
        })
      : null

    const subreddit = (parentAction?.data as any)?.subreddit || "unknown"

    // Convert comment ID to full Reddit name format (t1_<id> for comments)
    // If it already starts with t1_ or t3_, use as-is, otherwise add t1_ prefix
    const parentFullname = params.replyingToPlatformId.startsWith('t')
      ? params.replyingToPlatformId
      : `t1_${params.replyingToPlatformId}`

    // Build parentPost context for UI display
    // selftext contains what we're replying to (always the user's comment)
    const parentPost = parentAction ? {
      id: (parentAction.data as any).posted?.id || params.incomingReply.parentPlatformId,
      title: (parentAction.data as any).title || "Post",
      selftext: params.incomingReply.replyContent, // The user's comment we're replying to
      author: params.incomingReply.authorUsername, // The user who wrote the comment
      subreddit,
    } : undefined

    const [action] = await db
      .insert(actionsTable)
      .values({
        agentId: params.agentId,
        client: "reddit",
        type: "comment",
        status: params.autoApprove ? "approved" : "pending",
        data: {
          client: "reddit",
          type: "comment",
          subreddit,
          parentId: parentFullname,
          content: params.replyContent,
          parentPost,
          variations: [{ text: params.replyContent }],
          selectedIndex: 0,
        } as any,
      })
      .returning()

    return action.id
  }

  /**
   * Mark reply as processed without generating response
   */
  private async markAsProcessedWithoutResponse(incomingReplyId: string): Promise<void> {
    await db
      .update(incomingRepliesTable)
      .set({
        processed: true,
        responseGenerated: false,
        processedAt: new Date(),
      })
      .where(eq(incomingRepliesTable.id, incomingReplyId))
  }
}
