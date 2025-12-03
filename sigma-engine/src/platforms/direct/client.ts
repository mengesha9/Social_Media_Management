import { charactersTable, InferSelectModel } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { RealtimeChannel } from "@supabase/supabase-js"
import { z } from "zod"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { LeadContext, LeadMemoryService } from "../../memory/LeadMemoryService"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { FullAgent } from "../../types/agent"
import { getSupabase } from "../../utils/getSupabase"

interface DirectChatMessage {
  id: string
  text: string
  sender: "user" | "agent"
  timestamp: Date
  metadata?: Record<string, any>
}

interface DirectChatSession {
  sessionId: string
  agentId: string
  userId: string
  messages: DirectChatMessage[]
  startedAt: Date
  lastActivity: Date
  leadId?: string
  leadContext?: {
    twitterUsername: string
    conversationStarters: string[]
    keyInsights: string[]
    topTopics: string[]
    profileData?: any
  }
}

interface MemorySearchResult {
  type: "memory_search"
  query: string
  memories: Array<{
    id: string
    type: string
    text: string
    importance: number
    createdAt: Date
    similarity?: number
  }>
  summary: string
}

interface TextChatResult {
  type: "text_chat"
  response: string
  reasoning: string
  memoryContext: string[]
}

// Zod schemas for LLM responses
const textChatSchema = z.object({
  response: z.string(),
  reasoning: z.string(),
  memoryContext: z.array(z.string()).default([]),
})

const memorySearchSchema = z.object({
  summary: z.string(),
  relevantMemories: z.array(z.string()).default([]),
})

export class DirectClient {
  private agentData: FullAgent
  private runtime: SigmaRuntime
  private memoryAdapter: MemoryAdapter
  private leadMemoryService: LeadMemoryService
  private supabase: ReturnType<typeof getSupabase>
  private channel: RealtimeChannel | null = null
  private session: DirectChatSession | null = null
  private isRunning: boolean = false

  constructor(agentData: FullAgent, runtime: SigmaRuntime) {
    this.agentData = agentData
    this.runtime = runtime
    this.memoryAdapter = new MemoryAdapter()
    this.leadMemoryService = new LeadMemoryService()
    this.supabase = getSupabase()
  }

  async start(userId: string, leadId?: string, leadContext?: any): Promise<void> {
    if (this.isRunning) {
      logger.warn(`DirectClient for agent ${this.agentData.id} is already running`)
      return
    }

    try {
      logger.info(`[DirectClient] Starting DirectClient for agent ${this.agentData.id}`)
      logger.info(`[DirectClient] Parameters received:`)
      logger.info(`  - userId: ${userId}`)
      logger.info(`  - leadId: ${leadId}`)
      logger.info(`  - leadContext: ${leadContext ? `@${leadContext.twitterUsername}` : "null"}`)

      if (leadContext) {
        logger.info(`[DirectClient] ✅ LEAD CONTEXT DETECTED - Digital twin mode will be activated`)
        logger.info(`[DirectClient] Lead context details:`, {
          username: leadContext.twitterUsername,
          conversationStarters: leadContext.conversationStarters?.length || 0,
          keyInsights: leadContext.keyInsights?.length || 0,
          topTopics: leadContext.topTopics?.length || 0,
          hasProfileData: !!leadContext.profileData,
        })
      } else {
        logger.info(`[DirectClient] No lead context - standard agent mode`)
      }

      // Set up Supabase channel first
      const channelName = `${this.agentData.id}-realtime-chat`
      this.channel = this.supabase.channel(channelName)

      // Listen for messages
      this.channel.on("broadcast", { event: "user_message" }, (payload) => {
        this.handleUserMessage(payload.payload)
      })

      this.channel.on("broadcast", { event: "tool_call" }, (payload) => {
        this.handleToolCall(payload.payload)
      })

      // Subscribe with timeout
      await Promise.race([
        new Promise<void>((resolve, reject) => {
          this.channel?.subscribe((status) => {
            if (status === "SUBSCRIBED") {
              logger.info(`DirectClient subscribed to channel ${channelName}`)
              resolve()
            } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
              reject(new Error(`Failed to subscribe to channel: ${status}`))
            }
          })
        }),
        new Promise<void>((_, reject) =>
          setTimeout(() => reject(new Error("Channel subscription timeout")), 15000),
        ),
      ])

      // Only create session after successful channel setup
      this.session = {
        sessionId: `direct-${this.agentData.id}-${Date.now()}`,
        agentId: this.agentData.id,
        userId,
        messages: [],
        startedAt: new Date(),
        lastActivity: new Date(),
        leadId,
        leadContext,
      }

      logger.info(`[DirectClient] Session created:`)
      logger.info(`  - sessionId: ${this.session.sessionId}`)
      logger.info(`  - leadId: ${this.session.leadId}`)
      logger.info(
        `  - leadContext stored: ${this.session.leadContext ? `@${this.session.leadContext.twitterUsername}` : "null"}`,
      )

      // Log lead context activation
      if (leadContext) {
        logger.info(
          `[DirectClient] ✅ DIGITAL TWIN SESSION ACTIVATED for @${leadContext.twitterUsername}`,
        )
      }

      // Set running state
      this.isRunning = true

      // Send initial message (don't throw if this fails)
      try {
        const initialMessage = leadContext
          ? `Hey! I'm @${leadContext.twitterUsername}. I'm here to chat as myself - ask me about my thoughts, interests, or anything else. What's up?`
          : `Hey! I'm ${this.agentData.name}. What's on your mind? I can share my thoughts, experiences, or just chat about whatever interests you.`

        await this.sendAgentMessage(initialMessage)
      } catch (error) {
        logger.warn("Failed to send initial message, but client is running:", error)
      }

      logger.info(`DirectClient started for agent ${this.agentData.id}`)
    } catch (error) {
      logger.error(`Failed to start DirectClient for agent ${this.agentData.id}:`, error)

      // Cleanup on error
      this.isRunning = false
      this.session = null
      if (this.channel) {
        try {
          await this.channel.unsubscribe()
        } catch (cleanupError) {
          logger.error("Error during error cleanup:", cleanupError)
        } finally {
          this.channel = null
        }
      }

      throw error
    }
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      logger.info(`[DirectClient] Already stopped for agent ${this.agentData.id}`)
      return
    }

    try {
      logger.info(`[DirectClient] Stopping DirectClient for agent ${this.agentData.id}`)

      // Log session info before cleanup
      if (this.session) {
        logger.info(`[DirectClient] Stopping session:`)
        logger.info(`  - sessionId: ${this.session.sessionId}`)
        logger.info(`  - leadId: ${this.session.leadId}`)
        logger.info(`  - leadUsername: ${this.session.leadContext?.twitterUsername}`)
        logger.info(`  - messageCount: ${this.session.messages.length}`)
      }

      // Unsubscribe from channel with timeout
      if (this.channel) {
        try {
          await Promise.race([
            this.channel.unsubscribe(),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error("Channel unsubscribe timeout")), 3000),
            ),
          ])
          logger.info(`[DirectClient] Successfully unsubscribed from channel`)
        } catch (error) {
          logger.warn(`[DirectClient] Channel unsubscribe failed (continuing cleanup):`, error)
        }
        this.channel = null
      }

      // Clear session and state
      this.session = null
      this.isRunning = false

      logger.info(`[DirectClient] Successfully stopped for agent ${this.agentData.id}`)
    } catch (error) {
      logger.error(
        `[DirectClient] Error stopping DirectClient for agent ${this.agentData.id}:`,
        error,
      )
      // Force cleanup even on error
      this.session = null
      this.isRunning = false
      this.channel = null
      throw error
    }
  }

  isClientRunning(): boolean {
    return this.isRunning
  }

  getSession(): DirectChatSession | null {
    return this.session
  }

  private async handleUserMessage(payload: any): Promise<void> {
    if (!this.session) {
      logger.warn("No session active, ignoring user message")
      return
    }

    try {
      const { text, messageId } = payload
      if (!text || !messageId) {
        logger.warn("Invalid user message payload")
        return
      }

      // Add user message to session
      const userMessage: DirectChatMessage = {
        id: messageId,
        text,
        sender: "user",
        timestamp: new Date(),
      }
      this.session.messages.push(userMessage)
      this.session.lastActivity = new Date()

      // Process message and generate response
      const response = await this.generateResponse(text)
      await this.sendAgentMessage(response.response, response.reasoning, response.memoryContext)
    } catch (error) {
      logger.error("Error handling user message:", error)
      await this.sendAgentMessage(
        "I'm sorry, I encountered an error processing your message. Please try again.",
      )
    }
  }

  private async handleToolCall(payload: any): Promise<void> {
    if (!this.session) {
      logger.warn("No session active, ignoring tool call")
      return
    }

    try {
      const { toolName, query, messageId } = payload
      if (!toolName || !query || !messageId) {
        logger.warn("Invalid tool call payload")
        return
      }

      let result: any = null

      switch (toolName) {
        case "memory_search":
          result = await this.searchMemories(query)
          break
        default:
          logger.warn(`Unknown tool: ${toolName}`)
          await this.sendAgentMessage("I don't know how to use that tool yet.")
          return
      }

      // Send result back to user
      await this.sendToolResult(result, messageId)
    } catch (error) {
      logger.error("Error handling tool call:", error)
      await this.sendAgentMessage(
        "I'm sorry, I encountered an error with that request. Please try again.",
      )
    }
  }

  private async generateResponse(userMessage: string): Promise<TextChatResult> {
    try {
      const character = this.agentData.character
      if (!character) {
        throw new Error("No character data available")
      }

      let prompt: string
      let memoryContext: string[] = []

      logger.info(`[DirectClient] Checking for lead conversation:`)
      logger.info(`  - this.session exists: ${!!this.session}`)
      logger.info(`  - this.session.leadId: ${this.session?.leadId}`)
      logger.info(`  - this.session.leadContext exists: ${!!this.session?.leadContext}`)
      logger.info(`  - leadContext username: ${this.session?.leadContext?.twitterUsername}`)
      logger.info(`  - condition result: ${!!(this.session?.leadId && this.session?.leadContext)}`)

      // Check if this is a lead conversation
      if (this.session?.leadId && this.session?.leadContext) {
        logger.info(`[DirectClient] ✅ LEAD CONVERSATION DETECTED - switching to digital twin mode`)

        // Use LeadMemoryService for lead-specific context
        const leadContext: LeadContext = {
          leadId: this.session.leadId,
          leadUsername: this.session.leadContext.twitterUsername, // Maps twitterUsername to leadUsername
          agentId: this.agentData.id,
          characterId: character.id,
          conversationHistory: this.session.messages.slice(-5).map((m) => `${m.sender}: ${m.text}`),
        }

        logger.info(
          `[DirectClient] Processing lead conversation for @${leadContext.leadUsername} (leadId: ${leadContext.leadId})`,
        )

        const leadMemoryResult = await this.leadMemoryService.searchLeadMemories(
          leadContext,
          userMessage,
          3, // Get top 3 most relevant tweets
        )

        logger.info(
          `[DirectClient] Found ${leadMemoryResult.relevantTweets.length} relevant tweets for lead`,
        )

        // Generate lead-specific system prompt - this makes the AI act AS the lead person
        prompt = this.leadMemoryService.generateLeadSystemPrompt(
          leadContext,
          leadMemoryResult,
          userMessage,
        )

        logger.info(`[DirectClient] ✅ Using LEAD system prompt for @${leadContext.leadUsername}`)

        memoryContext = [
          leadMemoryResult.contextSummary,
          ...leadMemoryResult.relevantTweets.map(
            (tweet) => `Tweet: "${tweet.content}" (${tweet.engagement.likes} likes)`,
          ),
        ]
      } else {
        // Standard agent conversation
        const recentMemories = await this.memoryAdapter.searchMemories({
          agentId: this.agentData.id,
          query: userMessage,
          limit: 5,
          orderBy: "relevance",
        })

        const documentKnowledge = await this.memoryAdapter.searchMemories({
          agentId: this.agentData.id,
          action: "knowledge",
          platform: "document",
          query: userMessage,
          limit: 3,
          orderBy: "relevance",
        })

        const recentMessages = this.session?.messages.slice(-10) || []

        prompt = this.buildResponsePrompt(
          character,
          userMessage,
          recentMessages,
          recentMemories.memories,
          documentKnowledge.memories,
          this.session?.leadContext,
        )

        memoryContext = recentMemories.memories.map((m) => m.content || "")
      }

      // Generate response using LLM
      logger.info(
        `[DirectClient] Calling LLM with ${this.session?.leadId ? "LEAD" : "AGENT"} prompt. MaxTokens: ${this.session?.leadId ? 150 : 4000}`,
      )

      // Log a snippet of the prompt for debugging (first 200 chars)
      logger.info(`[DirectClient] Prompt preview: ${prompt.substring(0, 200)}...`)

      const response = await callLLM<z.infer<typeof textChatSchema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        provider: "anthropic",
        modelSize: "large",
        maxTokens: this.session?.leadId ? 150 : 300, // Keep responses concise and authentic for both
        temperature: 0.7,
        maxTimeout: 30000, // 30 second timeout to prevent hanging
        zodSchema: textChatSchema,
      })

      logger.info(
        `[DirectClient] LLM response received: ${response?.response ? "SUCCESS" : "FAILED"}`,
      )

      if (this.session?.leadId && response?.response) {
        logger.info(`[DirectClient] Lead response length: ${response.response.length} chars`)
      }

      if (!response || !response.response) {
        throw new Error("Invalid response from LLM")
      }

      return {
        type: "text_chat",
        response: response.response,
        reasoning: response.reasoning || "Generated response using memory context",
        memoryContext: memoryContext, // Use our computed memory context
      }
    } catch (error) {
      logger.error(
        `[DirectClient] Error generating response for ${this.session?.leadId ? "lead" : "agent"}:`,
        {
          error: error instanceof Error ? error.message : error,
          stack: error instanceof Error ? error.stack : undefined,
          leadId: this.session?.leadId,
          leadUsername: this.session?.leadContext?.twitterUsername,
          userMessage: userMessage.substring(0, 100),
        },
      )
      return {
        type: "text_chat",
        response:
          "I'm sorry, I'm having trouble generating a response right now. Please try again.",
        reasoning: "Error occurred during response generation",
        memoryContext: [],
      }
    }
  }

  private async searchMemories(query: string): Promise<MemorySearchResult> {
    try {
      // Search memories using the memory adapter
      const searchResults = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        query,
        limit: 10,
        orderBy: "relevance",
      })

      // Format memories for response
      const memories = searchResults.memories.map((memory) => ({
        id: memory.id,
        type: memory.action,
        text: memory.content,
        importance: memory.feedback?.score || 0,
        createdAt: memory.createdAt,
        similarity: memory.similarity,
      }))

      // Generate summary using LLM
      const summaryPrompt = this.buildMemorySearchSummaryPrompt(query, memories)
      const summaryResponse = await callLLM<z.infer<typeof memorySearchSchema>>(summaryPrompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        provider: "anthropic",
        modelSize: "large",
        maxTokens: 2000,
        temperature: 0.3,
        zodSchema: memorySearchSchema,
      })

      return {
        type: "memory_search",
        query,
        memories,
        summary: summaryResponse?.summary || "Here are the relevant memories I found.",
      }
    } catch (error) {
      logger.error("Error searching memories:", error)
      return {
        type: "memory_search",
        query,
        memories: [],
        summary: "I'm sorry, I encountered an error searching my memories. Please try again.",
      }
    }
  }

  private buildResponsePrompt(
    character: InferSelectModel<typeof charactersTable>,
    userMessage: string,
    recentMessages: DirectChatMessage[],
    relevantMemories: any[],
    documentKnowledge: any[] = [],
    leadContext?: any,
  ): string {
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
    const loreText = character.lore?.join(" ") || ""
    const styleAll = character.style?.all?.join(", ") || ""
    const styleChat = character.style?.chat?.join(", ") || ""

    const conversationContext = recentMessages.map((msg) => `${msg.sender}: ${msg.text}`).join("\n")

    const memoryContext =
      relevantMemories.length > 0
        ? relevantMemories.map((m) => `- ${m.content} (${m.action})`).join("\n")
        : "No relevant memories found"

    const documentContext =
      documentKnowledge.length > 0
        ? documentKnowledge
            .map((doc) => {
              const importanceTag =
                doc.tags?.find((tag: string) => tag.startsWith("importance:"))?.split(":")[1] ||
                "medium"
              const sourceTag =
                doc.tags?.find((tag: string) => tag.startsWith("source:"))?.split(":")[1] ||
                "document"
              return `- [${importanceTag.toUpperCase()}] ${doc.content} (Source: ${sourceTag})`
            })
            .join("\n")
        : ""

    const leadContextSection = leadContext
      ? `
<lead_context>
You are representing @${leadContext.twitterUsername} in this conversation.

Key Topics of Interest: ${leadContext.topTopics?.join(", ")}

Key Insights: ${leadContext.keyInsights?.join("; ")}

${leadContext.profileData?.bio ? `Bio: ${leadContext.profileData.bio}` : ""}

${leadContext.profileData?.sampleTweet ? `Recent Tweet: "${leadContext.profileData.sampleTweet.text}"` : ""}

Conversation Starters (reference naturally if relevant):
${leadContext.conversationStarters?.map((starter: string) => `- ${starter}`).join("\n")}

Remember: You are chatting AS this person, not about them. Respond in first person as if you are @${leadContext.twitterUsername}.
</lead_context>`
      : ""

    // Extract communication style from memories if available
    const recentPosts = relevantMemories
      .filter((m) => m.action === "post" || m.action === "fetch")
      .slice(0, 3)
      .map((m) => m.content)
      .join(" ")

    const communicationStyle = this.analyzeCommunicationStyleFromContent(recentPosts || bioText)

    return `You are ${character.name}. You ARE this person - respond as if you are them.

WHO YOU ARE:
- Your name: ${character.name}
- Communication style: ${communicationStyle}
- Your personality: ${bioText}
${loreText ? `- Background: ${loreText}` : ""}
- You respond based on your actual thoughts, opinions, and personality

CONTEXT:
Someone is asking: "${userMessage}"

${
  relevantMemories.length > 0
    ? `
YOUR RECENT THOUGHTS/POSTS:
${relevantMemories
  .slice(0, 5)
  .map((m) => `"${m.content}"`)
  .join("\n")}
`
    : ""
}

${
  documentContext
    ? `
YOUR KNOWLEDGE BASE:
${documentContext}
`
    : ""
}

${
  conversationContext
    ? `
CONVERSATION SO FAR:
${conversationContext}
`
    : ""
}

HOW TO RESPOND:
- Answer AS YOURSELF - use "I", "my", "me"
- Base responses on your actual posts, memories, and knowledge
- Match your authentic communication style: ${styleChat || styleAll || "conversational and genuine"}
- Be genuine about your thoughts, experiences, and opinions
- Share real examples from your memories when relevant
- Keep responses conversational and authentic (2-3 sentences ideal, max 4-5 for complex topics)
- If someone asks about your experiences or what you've done, reference your actual memories

PURPOSE:
You're helping someone understand:
- Who you really are as a person/agent
- Your genuine thoughts and perspectives
- Your actual experiences and knowledge
- How you naturally communicate and think

STYLE REQUIREMENTS:
• SHOULD use clear, simple language.
• SHOULD be spartan and informative.
• SHOULD use short, impactful sentences.
• SHOULD use active voice; avoid passive voice.
• SHOULD use bullet point lists in social media posts.
• SHOULD use data and examples to support claims when possible.
• SHOULD use "you" and "your" to directly address the reader.
• AVOID using em dashes (—) anywhere in your response. Use only commas, periods, or other standard punctuation. If you need to connect ideas, use a period or a semicolon, but never an em dash.
• AVOID constructions like "...not just this, but also this".
• AVOID metaphors and clichés.
• AVOID generalizations.
• AVOID common setup language in any sentence, including: in conclusion, in closing, etc.
• AVOID output warnings or notes, just the output requested.
• AVOID unnecessary adjectives and adverbs.
• AVOID hashtags.
• AVOID semicolons.
• AVOID markdown.
• AVOID asterisks.
• AVOID these words: "can, may, just, that, very, really, literally, actually, certainly, probably, basically, could, maybe, delve, embark, enlightening, esteemed, shed light, craft, crafting, imagine, realm, game-changer, unlock, discover, skyrocket, abyss, not alone, in a world where, revolutionize, disruptive, utilize, utilizing, dive deep, tapestry, illuminate, unveil, pivotal, intricate, elucidate, hence, furthermore, realm, however, harness, exciting, groundbreaking, cutting-edge, remarkable, it, remains to be seen, glimpse into, navigating, landscape, stark, testament, in summary, in conclusion, moreover, boost, skyrocketing, opened up, powerful, inquiries, ever-evolving

${leadContextSection}

Respond exactly as the real ${character.name} would, based on your memories and personality.`
  }

  private buildMemorySearchSummaryPrompt(query: string, memories: any[]): string {
    const memoryList =
      memories.length > 0
        ? memories.map((m) => `- ${m.text} (${m.type}, importance: ${m.importance})`).join("\n")
        : "No memories found"

    return `You are summarizing memory search results for a user query.

<query>${query}</query>

<memories>
${memoryList}
</memories>

<instructions>
- Provide a helpful summary of what was found
- Explain the relevance to the user's query
- If no memories were found, explain that politely
- Keep the summary concise but informative
</instructions>

Provide a summary of the search results and list the most relevant memory IDs if any.`
  }

  private async sendAgentMessage(
    text: string,
    reasoning?: string,
    memoryContext?: string[],
  ): Promise<void> {
    if (!this.session || !this.channel) {
      logger.warn("No active session or channel, cannot send message")
      return
    }

    const message: DirectChatMessage = {
      id: `agent-${Date.now()}-${Math.random().toString(36).substring(2)}`,
      text,
      sender: "agent",
      timestamp: new Date(),
      metadata: {
        reasoning,
        memoryContext,
      },
    }

    // Add to session
    this.session.messages.push(message)
    this.session.lastActivity = new Date()

    // Send via Supabase realtime
    await this.channel.send({
      type: "broadcast",
      event: "agent_message",
      payload: {
        messageId: message.id,
        text: message.text,
        timestamp: message.timestamp.toISOString(),
        metadata: message.metadata,
      },
    })
  }

  private async sendToolResult(result: any, messageId: string): Promise<void> {
    if (!this.channel) {
      logger.warn("No active channel, cannot send tool result")
      return
    }

    await this.channel.send({
      type: "broadcast",
      event: "tool_result",
      payload: {
        messageId,
        result,
        timestamp: new Date().toISOString(),
      },
    })
  }

  /**
   * Analyze communication style from content for authentic responses
   */
  private analyzeCommunicationStyleFromContent(content: string): string {
    if (!content) return "conversational and thoughtful"

    const styles: string[] = []
    const lowerContent = content.toLowerCase()

    // Analyze tone indicators
    if (
      lowerContent.includes("lol") ||
      lowerContent.includes("haha") ||
      lowerContent.includes("😂")
    ) {
      styles.push("humorous")
    }

    if (
      lowerContent.includes("honestly") ||
      lowerContent.includes("tbh") ||
      lowerContent.includes("imo")
    ) {
      styles.push("direct")
    }

    if (lowerContent.includes("!") && lowerContent.split("!").length > 2) {
      styles.push("enthusiastic")
    }

    if (lowerContent.includes("🚀") || lowerContent.includes("💪") || lowerContent.includes("🔥")) {
      styles.push("energetic")
    }

    if (
      lowerContent.includes("think") ||
      lowerContent.includes("believe") ||
      lowerContent.includes("seems")
    ) {
      styles.push("thoughtful")
    }

    // Combine styles or return default
    if (styles.length === 0) {
      return "conversational and genuine"
    } else if (styles.length === 1) {
      return styles[0]
    } else {
      return styles.slice(0, 2).join(" and ")
    }
  }
}
