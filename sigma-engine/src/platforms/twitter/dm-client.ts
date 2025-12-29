import {
  actionsTable,
  and,
  db,
  dmListsTable,
  dmTargetsTable,
  eq,
  gte,
  inArray,
  PostVariation,
  sql,
  TwitterDMData,
} from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { TwitterOAuthClient, TwitterRateLimitError } from "@squib/twitter-oauth"
import { z } from "zod"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { ANTHROPIC_KEY } from "../../index"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { FullTwitterAgent } from "../../types/agent"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { TwitterClient } from "./client"

const dmGenerationSchema = z.object({
  message: z.string(),
  reasoning: z.string(),
  tone: z.string(),
})

const dmVariationsSchema = z.object({
  variations: z.array(
    z.object({
      message: z.string(),
      reasoning: z.string(),
      tone: z.string(),
      style: z.string().optional(),
      objectives: z.array(z.string()).optional(),
      lengthType: z.enum(["shorter", "standard", "longer"]).optional(),
    }),
  ),
})

export class TwitterDMClient {
  private agentData: FullTwitterAgent
  private settings: any
  private credentials: any
  private memoryAdapter: MemoryAdapter | null = null
  private runtime: SigmaRuntime
  private isRunning: boolean = false
  private processingInterval: NodeJS.Timeout | null = null
  private oauthClient: TwitterOAuthClient
  private twitterClient: TwitterClient

  private rateLimits = {
    count: 0,
    dailyCount: 0,
    limit: 0,
    dailyLimit: 0,
    resetAt: new Date(),
    dailyResetAt: new Date(),
  }

  private readonly PROCESSING_INTERVAL_MS = 30 * 60 * 1000
  private readonly MAX_DMS_PER_PROCESSING = 5

  constructor(
    agentData: FullTwitterAgent,
    runtime: SigmaRuntime,
    oauthClient: TwitterOAuthClient,
    twitterClient: TwitterClient,
    proxyConfig?: AgentProxyConfig,
  ) {
    this.agentData = agentData
    this.settings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.runtime = runtime
    this.oauthClient = oauthClient
    this.twitterClient = twitterClient
  }

  async initialize(): Promise<void> {
    try {
      this.memoryAdapter = new MemoryAdapter()
      await this.initializeRateLimits()

      logger.info(
        `TwitterDMClient initialized for agent ${this.agentData.id} (${this.credentials.username})`,
      )
    } catch (error) {
      logger.error("Failed to initialize TwitterDMClient:", error)
      throw error
    }
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn("TwitterDMClient is already running")
      return
    }

    if (this.settings.dmBehavior === "disabled") {
      logger.info("DM feature is disabled, skipping start")
      return
    }

    try {
      this.isRunning = true

      this.processingInterval = setInterval(async () => {
        try {
          await this.processDMLists()
        } catch (error) {
          logger.error("Error during scheduled DM processing:", error)
        }
      }, this.PROCESSING_INTERVAL_MS)

      logger.info("TwitterDMClient started successfully")

      setTimeout(async () => {
        try {
          await this.processDMLists()
        } catch (error) {
          logger.error("Error during initial DM processing:", error)
        }
      }, 10000)
    } catch (error) {
      logger.error("Failed to start TwitterDMClient:", error)
      throw error
    }
  }

  async stop(): Promise<void> {
    this.isRunning = false

    if (this.processingInterval) {
      clearInterval(this.processingInterval)
      this.processingInterval = null
    }

    logger.info("TwitterDMClient stopped")
  }

  private async initializeRateLimits(): Promise<void> {
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - now.getDay())
    weekStart.setHours(0, 0, 0, 0)

    const nextWeek = new Date(weekStart)
    nextWeek.setDate(weekStart.getDate() + 7)

    const dayStart = new Date(now)
    dayStart.setHours(0, 0, 0, 0)
    const nextDay = new Date(dayStart)
    nextDay.setDate(dayStart.getDate() + 1)

    try {
      const weeklyActions = await db
        .select({
          count: sql<number>`count(*)::int`,
        })
        .from(actionsTable)
        .where(
          and(
            eq(actionsTable.agentId, this.agentData.id),
            eq(actionsTable.client, "twitter"),
            eq(actionsTable.type, "dm"),
            gte(actionsTable.createdAt, weekStart),
            eq(actionsTable.status, "approved"),
          ),
        )

      const dailyActions = await db
        .select({
          count: sql<number>`count(*)::int`,
        })
        .from(actionsTable)
        .where(
          and(
            eq(actionsTable.agentId, this.agentData.id),
            eq(actionsTable.client, "twitter"),
            eq(actionsTable.type, "dm"),
            gte(actionsTable.createdAt, dayStart),
            eq(actionsTable.status, "approved"),
          ),
        )

      this.rateLimits = {
        count: weeklyActions[0]?.count || 0,
        dailyCount: dailyActions[0]?.count || 0,
        limit: this.settings.maxDmsPerWeek || 50,
        dailyLimit: this.settings.maxDmsPerDay || 10,
        resetAt: nextWeek,
        dailyResetAt: nextDay,
      }
    } catch (error) {
      logger.error("Failed to load rate limits from database:", error)
      this.rateLimits = {
        count: 0,
        dailyCount: 0,
        limit: this.settings.maxDmsPerWeek || 50,
        dailyLimit: this.settings.maxDmsPerDay || 10,
        resetAt: nextWeek,
        dailyResetAt: nextDay,
      }
    }
  }

  private resetRateLimitsIfNeeded(): void {
    const now = new Date()

    if (now >= this.rateLimits.resetAt) {
      this.rateLimits.count = 0
      const nextWeek = new Date(now)
      nextWeek.setDate(now.getDate() - now.getDay() + 7)
      nextWeek.setHours(0, 0, 0, 0)
      this.rateLimits.resetAt = nextWeek
    }

    if (now >= this.rateLimits.dailyResetAt) {
      this.rateLimits.dailyCount = 0
      const nextDay = new Date(now)
      nextDay.setDate(now.getDate() + 1)
      nextDay.setHours(0, 0, 0, 0)
      this.rateLimits.dailyResetAt = nextDay
    }
  }

  private canSendDM(): boolean {
    this.resetRateLimitsIfNeeded()

    if (this.settings.dmBehavior === "disabled") {
      return false
    }

    const weeklyRemaining = this.rateLimits.limit - this.rateLimits.count
    const dailyRemaining = this.rateLimits.dailyLimit - this.rateLimits.dailyCount

    return weeklyRemaining > 0 && dailyRemaining > 0
  }

  private async processDMLists(): Promise<void> {
    if (!this.memoryAdapter || this.settings.dmBehavior === "disabled") {
      return
    }

    try {
      const lists = await db.query.dmListsTable.findMany({
        where: eq(dmListsTable.agentId, this.agentData.id),
      })

      if (lists.length === 0) {
        return
      }

      const listIds = lists.map((list) => list.id)
      const targets = await db.query.dmTargetsTable.findMany({
        where: inArray(dmTargetsTable.listId, listIds),
      })

      const targetsByListId = new Map<string, typeof targets>()
      for (const target of targets) {
        if (!targetsByListId.has(target.listId)) {
          targetsByListId.set(target.listId, [])
        }
        targetsByListId.get(target.listId)!.push(target)
      }

      for (const list of lists) {
        if (!this.canSendDM()) {
          logger.info("DM rate limit reached, stopping processing")
          break
        }

        const listWithTargets = {
          ...list,
          targets: targetsByListId.get(list.id) || [],
        }

        await this.processDMList(list.id)
      }
    } catch (error) {
      logger.error("Failed to process DM lists:", error)
    }
  }

  private async processDMList(listId: string): Promise<void> {
    try {
      const list = await db.query.dmListsTable.findFirst({
        where: eq(dmListsTable.id, listId),
        with: {
          targets: {
            where: eq(dmTargetsTable.status, "pending"),
            limit: this.MAX_DMS_PER_PROCESSING,
          },
        },
      })

      if (!list || !list.messagingFocus) {
        return
      }

      for (const target of list.targets || []) {
        if (!this.canSendDM()) {
          break
        }

        try {
          await this.processDMTarget(target, list.id, list.messagingFocus || "")
        } catch (error) {
          logger.error(`Failed to process DM target ${target.id}:`, error)
          await db
            .update(dmTargetsTable)
            .set({
              status: "failed",
              errorMessage: error instanceof Error ? error.message : String(error),
              updatedAt: new Date(),
            })
            .where(eq(dmTargetsTable.id, target.id))
        }
      }
    } catch (error) {
      logger.error(`Failed to process DM list ${listId}:`, error)
    }
  }

  private async processDMTarget(
    target: any,
    listId: string,
    messagingFocus: string,
  ): Promise<void> {
    let userId = target.userId

    if (!userId && target.handle) {
      try {
        const userInfo = await this.oauthClient.getUserByUsername(target.handle)
        userId = userInfo.id

        await db
          .update(dmTargetsTable)
          .set({
            userId: userId,
            updatedAt: new Date(),
          })
          .where(eq(dmTargetsTable.id, target.id))
      } catch (error) {
        logger.error(`Failed to resolve user ID for handle ${target.handle}:`, error)
        throw error
      }
    }

    if (!userId) {
      throw new Error("User ID is required to send DM")
    }

    let recentPosts = target.recentPostContext

    if (!recentPosts || !Array.isArray(recentPosts) || recentPosts.length === 0) {
      try {
        const tweets = await this.oauthClient.getRecentTweetsForUser(userId, 5)
        recentPosts = tweets

        await db
          .update(dmTargetsTable)
          .set({
            recentPostContext: tweets,
            updatedAt: new Date(),
          })
          .where(eq(dmTargetsTable.id, target.id))
      } catch (error) {
        logger.warn(`Failed to fetch recent tweets for user ${userId}:`, error)
        recentPosts = []
      }
    }

    const dmResult = await this.generateDM(target, messagingFocus, recentPosts)
    await this.queueDMAction(target, listId, dmResult.message, dmResult.variations)
  }

  private async generateDM(
    target: any,
    messagingFocus: string,
    recentPosts: any[],
  ): Promise<{
    message: string
    variations: PostVariation[]
  }> {
    const character = this.agentData.character
    if (!character) {
      throw new Error("Character data is required")
    }

    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
    const loreText = character.lore?.join(" ") || ""

    const recentPostsText = recentPosts
      .slice(0, 5)
      .map((post: any) => `"${post.text || ""}"`)
      .join("\n")

    const minLength = 500
    const maxLength = 2000

    const prompt = `You are ${character.name}. You need to send a direct message to @${target.handle}${target.name ? ` (${target.name})` : ""}.

<character>
<name>${character.name}</name>
<bio>${bioText}</bio>
<lore>${loreText}</lore>
<topics>${character.topics?.join(", ") || ""}</topics>
</character>

<messaging_focus>
${messagingFocus}
</messaging_focus>

<target_context>
Handle: @${target.handle}
${target.name ? `Name: ${target.name}` : ""}
${recentPostsText ? `Recent posts:\n${recentPostsText}` : "No recent posts available"}
</target_context>

<task>
Create a personalized direct message to @${target.handle} following the messaging focus. The message should be:
- Personalized based on their recent posts
- Authentic to your character
- Professional but friendly
- Between ${minLength} and ${maxLength} characters
- Focused on the messaging focus provided
</task>

Return your response in this JSON format:
{
  "message": "your personalized DM message",
  "reasoning": "why this message works",
  "tone": "describe the tone"
}`

    const response = await callLLM<z.infer<typeof dmGenerationSchema>>(prompt, {
      apiKey: ANTHROPIC_KEY,
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 2000,
      temperature: 0.8,
      zodSchema: dmGenerationSchema,
    })

    if (!response?.message) {
      throw new Error("Failed to generate DM message")
    }

    let message = response.message
    if (message.length > maxLength) {
      message = message.substring(0, maxLength - 3) + "..."
    }
    if (message.length < minLength) {
      message = message + " Looking forward to connecting!"
    }

    let variations: PostVariation[] = []
    try {
      const variationsPrompt = this.buildDMVariationsPrompt(
        character,
        message,
        response.reasoning,
        target,
        minLength,
        maxLength,
        messagingFocus,
      )

      const variationsResponse = await callLLM<z.infer<typeof dmVariationsSchema>>(
        variationsPrompt,
        {
          apiKey: ANTHROPIC_KEY,
          provider: "anthropic",
          modelSize: "large",
          maxTokens: 4000,
          temperature: 0.9,
          zodSchema: dmVariationsSchema,
        },
      )

      if (variationsResponse?.variations) {
        variations = variationsResponse.variations.map((v) => ({
          content:
            v.message && v.message.length > maxLength
              ? v.message.substring(0, maxLength - 3) + "..."
              : v.message || "",
          thought: v.reasoning,
          style: v.style || "standard",
          objectives: v.objectives || ["Engaging DM variation"],
          lengthType: v.lengthType || "standard",
        }))
      }
    } catch (error) {
      logger.warn("Failed to generate DM variations, continuing with original only:", error)
    }

    const allVariations: PostVariation[] = [
      {
        content: message,
        thought: response.reasoning,
        style: "original",
        objectives: ["Primary DM following messaging focus"],
        isOriginal: true,
      },
      ...variations,
    ]

    return {
      message,
      variations: allVariations,
    }
  }

  private buildDMVariationsPrompt(
    character: any,
    originalMessage: string,
    originalReasoning: string,
    target: any,
    minLength: number,
    maxLength: number,
    messagingFocus?: string,
  ): string {
    const characterName = character.name

    return `You are ${characterName}. You've created this direct message:

<original_message>
${originalMessage}
</original_message>

<original_reasoning>
${originalReasoning}
</original_reasoning>

<target>
@${target.handle}${target.name ? ` (${target.name})` : ""}
</target>

${
  messagingFocus
    ? `<messaging_focus>
${messagingFocus}
</messaging_focus>

`
    : ""
}Create 4 different variations of this DM that maintain the same core message but offer different approaches.

Return your response in this JSON format:
{
  "variations": [
    {
      "message": "shorter version (${Math.floor(minLength * 0.8)}-${Math.floor(maxLength * 0.6)} chars)",
      "reasoning": "explain why this variation works",
      "tone": "describe the tone",
      "style": "concise",
      "objectives": ["be brief", "maintain impact"],
      "lengthType": "shorter"
    },
    {
      "message": "standard variation with different wording",
      "reasoning": "explain the approach",
      "tone": "describe the tone",
      "style": "standard",
      "objectives": ["maintain core message", "different phrasing"],
      "lengthType": "standard"
    },
    {
      "message": "longer detailed version (up to ${maxLength} chars)",
      "reasoning": "explain the elaboration",
      "tone": "describe the tone",
      "style": "detailed",
      "objectives": ["provide more depth", "expand on ideas"],
      "lengthType": "longer"
    },
    {
      "message": "alternative angle or framing",
      "reasoning": "explain the different perspective",
      "tone": "describe the tone",
      "style": "alternative",
      "objectives": ["different angle", "fresh perspective"],
      "lengthType": "standard"
    }
  ]
}

<requirements>
- Each variation must stay true to ${characterName}'s voice
- Maintain the core message and intent
- Keep DMs professional but friendly
- Each must be between ${minLength} and ${maxLength} characters
- Provide distinct value - not just minor word changes
- Include all required fields: message, reasoning, tone, style, objectives, lengthType
</requirements>`
  }

  private async queueDMAction(
    target: any,
    listId: string,
    message: string,
    variations: PostVariation[],
  ): Promise<void> {
    const dmBehavior = this.settings.dmBehavior || "approval"

    if (dmBehavior !== "auto") {
      const allPendingDMs = await db.query.actionsTable.findMany({
        where: and(
          eq(actionsTable.agentId, this.agentData.id),
          eq(actionsTable.type, "dm"),
          eq(actionsTable.status, "pending"),
        ),
      })

      const existingForTarget = allPendingDMs.find((action) => {
        const actionData = action.data as any
        return actionData.recipientHandle === target.handle || actionData.targetId === target.id
      })

      if (existingForTarget) {
        logger.info(`Skipping DM generation for ${target.handle}: pending DM already exists`)
        return
      }
    }

    let userId = target.userId
    if (!userId && target.handle) {
      try {
        const userInfo = await this.oauthClient.getUserByUsername(target.handle)
        userId = userInfo.id

        await db
          .update(dmTargetsTable)
          .set({
            userId: userId,
            updatedAt: new Date(),
          })
          .where(eq(dmTargetsTable.id, target.id))
      } catch (error) {
        logger.error(`Failed to resolve user ID for handle ${target.handle}:`, error)
        throw new Error(
          `Failed to resolve user ID for handle ${target.handle}. Cannot create DM action.`,
        )
      }
    }

    if (!userId) {
      throw new Error("User ID is required to create DM action")
    }

    const dmData: TwitterDMData = {
      type: "dm",
      recipientHandle: target.handle,
      recipientUserId: userId,
      message,
      listId,
      targetId: target.id,
      variations,
      selectedIndex: 0,
    }

    if (dmBehavior === "auto") {
      await this.sendDMDirectly(dmData)
    } else {
      await db.insert(actionsTable).values({
        agentId: this.agentData.id,
        client: "twitter",
        type: "dm",
        status: "pending",
        data: { client: "twitter", ...dmData },
      })
    }
  }

  async sendDM(
    actionId: string,
  ): Promise<{ success: boolean; rateLimited?: boolean; resetAt?: number }> {
    const action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, actionId),
    })

    if (!action || action.type !== "dm") {
      throw new Error("Action not found or not a DM action")
    }

    this.resetRateLimitsIfNeeded()

    if (!this.canSendDM()) {
      const error = new Error(
        `Rate limit exceeded. Daily: ${this.rateLimits.dailyCount}/${this.rateLimits.dailyLimit}, Weekly: ${this.rateLimits.count}/${this.rateLimits.limit}`,
      )
      await db
        .update(actionsTable)
        .set({
          status: "failed",
          data: {
            client: "twitter",
            ...(action.data as any),
            errorMessage: error.message,
          },
          updatedAt: new Date(),
        })
        .where(eq(actionsTable.id, actionId))
      throw error
    }

    const dmData = action.data as TwitterDMData

    let recipientUserId = dmData.recipientUserId
    if (!recipientUserId && dmData.recipientHandle) {
      try {
        logger.info(
          `Resolving user ID for handle ${dmData.recipientHandle} in DM action ${actionId}`,
        )
        const userInfo = await this.oauthClient.getUserByUsername(dmData.recipientHandle)
        recipientUserId = userInfo.id

        const updatedData: TwitterDMData = {
          ...dmData,
          recipientUserId: recipientUserId,
        }

        await db
          .update(actionsTable)
          .set({
            data: { client: "twitter", ...updatedData },
            updatedAt: new Date(),
          })
          .where(eq(actionsTable.id, actionId))
      } catch (error) {
        logger.error(`Failed to resolve user ID for handle ${dmData.recipientHandle}:`, error)
        throw new Error(
          `Failed to resolve user ID for handle ${dmData.recipientHandle}. Cannot send DM.`,
        )
      }
    }

    if (!recipientUserId) {
      throw new Error("Recipient user ID is required")
    }

    const selectedVariation = dmData.variations?.[dmData.selectedIndex || 0]
    const message = selectedVariation?.content || dmData.message

    try {
      const result = await this.oauthClient.sendDirectMessage(recipientUserId, message)

      const updatedData: TwitterDMData = {
        ...dmData,
        recipientUserId: recipientUserId,
        posted: {
          tweetId: result.messageId,
          postedAt: new Date(),
        },
      }

      await db
        .update(actionsTable)
        .set({
          status: "approved",
          data: { client: "twitter", ...updatedData },
          updatedAt: new Date(),
        })
        .where(eq(actionsTable.id, actionId))

      if (dmData.targetId) {
        await db
          .update(dmTargetsTable)
          .set({
            status: "sent",
            sentAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(dmTargetsTable.id, dmData.targetId))
      }

      this.rateLimits.count++
      this.rateLimits.dailyCount++

      logger.info(`DM sent successfully to ${dmData.recipientHandle}`)
      return { success: true }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      const isRateLimitError = error instanceof TwitterRateLimitError

      let finalErrorMessage = errorMessage
      let newStatus: "pending" | "failed" = "failed"

      if (isRateLimitError) {
        const resetAt = error.resetAt ? new Date(error.resetAt).toLocaleString() : "unknown"
        finalErrorMessage = `Twitter API rate limit exceeded. Please try again after ${resetAt}. ${errorMessage}`
        newStatus = "pending"
        logger.warn(
          `DM rate limited for ${dmData.recipientHandle}, keeping action pending for retry after ${resetAt}`,
        )
      } else {
        logger.error(`Failed to send DM to ${dmData.recipientHandle}:`, error)
      }

      await db
        .update(actionsTable)
        .set({
          status: newStatus,
          data: {
            client: "twitter",
            ...(dmData as any),
            errorMessage: finalErrorMessage,
          },
          updatedAt: new Date(),
        })
        .where(eq(actionsTable.id, actionId))

      if (dmData.targetId) {
        await db
          .update(dmTargetsTable)
          .set({
            status: isRateLimitError ? "pending" : "failed",
            errorMessage: finalErrorMessage,
            updatedAt: new Date(),
          })
          .where(eq(dmTargetsTable.id, dmData.targetId))
      }

      if (isRateLimitError) {
        return {
          success: false,
          rateLimited: true,
          resetAt: error.resetAt,
        }
      }

      throw error
    }
  }

  private async sendDMDirectly(dmData: TwitterDMData): Promise<void> {
    if (!dmData.recipientUserId) {
      throw new Error("Recipient user ID is required")
    }

    const selectedVariation = dmData.variations?.[dmData.selectedIndex || 0]
    const message = selectedVariation?.content || dmData.message

    try {
      const result = await this.oauthClient.sendDirectMessage(dmData.recipientUserId, message)

      const actionData: TwitterDMData = {
        ...dmData,
        posted: {
          tweetId: result.messageId,
          postedAt: new Date(),
        },
      }

      await db.insert(actionsTable).values({
        agentId: this.agentData.id,
        client: "twitter",
        type: "dm",
        status: "approved",
        data: { client: "twitter", ...actionData },
      })

      if (dmData.targetId) {
        await db
          .update(dmTargetsTable)
          .set({
            status: "sent",
            sentAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(dmTargetsTable.id, dmData.targetId))
      }

      this.rateLimits.count++
      this.rateLimits.dailyCount++

      logger.info(`DM sent successfully to ${dmData.recipientHandle}`)
    } catch (error) {
      if (dmData.targetId) {
        await db
          .update(dmTargetsTable)
          .set({
            status: "failed",
            errorMessage: error instanceof Error ? error.message : String(error),
            updatedAt: new Date(),
          })
          .where(eq(dmTargetsTable.id, dmData.targetId))
      }

      throw error
    }
  }

  async generateDMVariations(
    actionId: string,
    existingContent: string,
  ): Promise<{ variations: PostVariation[] } | null> {
    try {
      const existingAction = await db.query.actionsTable.findFirst({
        where: eq(actionsTable.id, actionId),
      })

      if (!existingAction) {
        throw new Error(`Action not found: ${actionId}`)
      }

      if (existingAction.type !== "dm") {
        throw new Error(`Action ${actionId} is not a DM`)
      }

      const actionData = existingAction.data as TwitterDMData & { client: "twitter" }
      const target = actionData.recipientHandle
        ? await db.query.dmTargetsTable.findFirst({
            where: eq(dmTargetsTable.handle, actionData.recipientHandle),
          })
        : null

      const list = actionData.listId
        ? await db.query.dmListsTable.findFirst({
            where: eq(dmListsTable.id, actionData.listId),
          })
        : null

      const character = this.agentData.character
      if (!character) {
        throw new Error("No character data available")
      }

      const minLength = 50
      const maxLength = 10000

      const variationsPrompt = this.buildDMVariationsPrompt(
        character,
        existingContent,
        actionData.variations?.[0]?.thought || "Original DM message",
        target || { handle: actionData.recipientHandle || "", name: "" },
        minLength,
        maxLength,
        list?.messagingFocus || "",
      )

      const variationsResponse = await callLLM<z.infer<typeof dmVariationsSchema>>(
        variationsPrompt,
        {
          apiKey: ANTHROPIC_KEY,
          provider: "anthropic",
          modelSize: "large",
          maxTokens: 4000,
          temperature: 0.9,
          zodSchema: dmVariationsSchema,
        },
      )

      let variations: PostVariation[] = []
      if (variationsResponse?.variations) {
        variations = variationsResponse.variations.map((v) => ({
          content:
            v.message && v.message.length > maxLength
              ? v.message.substring(0, maxLength - 3) + "..."
              : v.message || "",
          thought: v.reasoning,
          style: v.style || "standard",
          objectives: v.objectives || ["Engaging DM variation"],
          lengthType: v.lengthType || "standard",
        }))
      }

      const newVariations: PostVariation[] = [
        {
          content: existingContent,
          thought: actionData.variations?.[0]?.thought || "Original version",
          style: "original",
          objectives: ["Primary DM following messaging focus"],
          isOriginal: true,
        },
        ...variations,
      ]

      const updatedDMData: TwitterDMData = {
        type: actionData.type,
        recipientHandle: actionData.recipientHandle,
        recipientUserId: actionData.recipientUserId,
        message: actionData.message,
        listId: actionData.listId,
        targetId: actionData.targetId,
        posted: actionData.posted,
        variations: newVariations,
        selectedIndex: 0,
      }

      await db
        .update(actionsTable)
        .set({
          data: {
            client: "twitter",
            ...updatedDMData,
          },
        })
        .where(eq(actionsTable.id, actionId))

      return {
        variations: newVariations,
      }
    } catch (error) {
      logger.error("Failed to generate DM variations:", error)
      throw error
    }
  }

  async discoverTargetsFromTimeline(listId: string): Promise<void> {
    const list = await db.query.dmListsTable.findFirst({
      where: eq(dmListsTable.id, listId),
    })

    if (!list || !list.autoDiscoverTargets) {
      return
    }

    try {
      const timeline = await this.oauthClient.getHomeTimeline(50)

      if (!timeline.data || timeline.data.length === 0) {
        return
      }

      const existingTargets = await db.query.dmTargetsTable.findMany({
        where: eq(dmTargetsTable.listId, listId),
        columns: { handle: true },
      })

      const existingHandles = new Set(existingTargets.map((t) => t.handle))

      const users = timeline.includes?.users || []
      const discoveredTargets = []

      for (const user of users) {
        if (user.username && !existingHandles.has(user.username)) {
          discoveredTargets.push({
            listId,
            handle: user.username,
            name: user.name,
            status: "pending",
          })
        }
      }

      if (discoveredTargets.length > 0) {
        await db.insert(dmTargetsTable).values(discoveredTargets)
        logger.info(`Discovered ${discoveredTargets.length} new targets for list ${listId}`)
      }
    } catch (error) {
      logger.error(`Failed to discover targets from timeline for list ${listId}:`, error)
      throw error
    }
  }
}
