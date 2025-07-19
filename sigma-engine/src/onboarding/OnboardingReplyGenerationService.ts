import z from "zod"
import logger from "@squib/logger"
import callLLM from "@squib/llm"
import { ANTHROPIC_KEY } from "../index"
import { MemoryAdapter } from "../memory/MemoryAdapter"
import { agentsTable, db, eq } from "@squib/db"
import { CONFIG } from "../config"

type GeneratedReply = {
  originalPost: string
  reply: string
  thought: string
  selectedAdjective: string
  selectedTopic: string
}

// Zod schema for runtime validation of CharacterFile
const CharacterFileSchema = z.object({
  system: z.string().min(1, "System prompt is required"),
  bio: z.array(z.string()).min(1, "Bio array must contain at least one entry"),
  lore: z.array(z.string()).min(1, "Lore array must contain at least one entry"),
  knowledge: z.array(z.string()).min(1, "Knowledge array must contain at least one entry"),
  messageExamples: z.array(z.array(z.any())).min(1, "Message examples are required"),
  postExamples: z.array(z.string()).min(1, "Post examples are required"),
  topics: z.array(z.string()).min(1, "Topics array must contain at least one entry"),
  style: z.object({
    all: z.array(z.string()).min(1, "Style 'all' array must contain at least one entry"),
    chat: z.array(z.string()).min(1, "Style 'chat' array must contain at least one entry"),
    post: z.array(z.string()).min(1, "Style 'post' array must contain at least one entry"),
  }),
  adjectives: z.array(z.string()).min(1, "Adjectives array must contain at least one entry"),
})

type CharacterFile = z.infer<typeof CharacterFileSchema>

// Using CONFIG from ../config.ts for consistency and security limits

function getRandomElement<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)]
}

// Generate random post scenarios for the character to reply to
function generateRandomPostScenarios(characterFile: CharacterFile): string[] {
  const scenarios = [
    `What's the best advice you've ever received about ${getRandomElement(characterFile.topics)}?`,
    `I'm struggling with ${getRandomElement(characterFile.topics)}. Any tips?`,
    `Hot take: ${getRandomElement(characterFile.topics)} is overrated. Thoughts?`,
    `Just started learning about ${getRandomElement(characterFile.topics)}. Where should I begin?`,
    `Anyone else think ${getRandomElement(characterFile.topics)} is getting too complicated?`,
    `What's one thing you wish people knew about ${getRandomElement(characterFile.topics)}?`,
    `Can someone explain ${getRandomElement(characterFile.topics)} in simple terms?`,
    `Unpopular opinion: ${getRandomElement(characterFile.topics)} isn't as important as people think`,
    `What are your thoughts on the future of ${getRandomElement(characterFile.topics)}?`,
    `I just had a breakthrough with ${getRandomElement(characterFile.topics)}! Anyone else experienced this?`,
    `Why is ${getRandomElement(characterFile.topics)} so difficult to understand?`,
    `Share your best ${getRandomElement(characterFile.topics)} resource`,
    `What's the biggest misconception about ${getRandomElement(characterFile.topics)}?`,
    `How has ${getRandomElement(characterFile.topics)} changed your life?`,
    `Is ${getRandomElement(characterFile.topics)} worth the hype?`,
    `The state of ${getRandomElement(characterFile.topics)} in 2024 is wild`,
    `Remember when ${getRandomElement(characterFile.topics)} was simple?`,
    `Why does everyone gatekeep ${getRandomElement(characterFile.topics)}?`,
    `${getRandomElement(characterFile.topics)} changed my perspective on everything`,
    `Controversial: ${getRandomElement(characterFile.topics)} might be reaching its limits`,
  ]

  return scenarios
}

export class OnboardingReplyGenerationService {
  private memoryAdapter: MemoryAdapter

  constructor() {
    this.memoryAdapter = new MemoryAdapter()
  }

  async generateReplies(
    characterFile: CharacterFile,
    n: number,
    typicalReplyLength?: [number, number],
    agentId?: string,
  ): Promise<GeneratedReply[]> {
    try {
      if (!characterFile) {
        throw new Error("Character file is required")
      }

      // Check agent platform for platform-specific logic
      let isLinkedInAgent = false
      let agentPlatform = "unknown"
      
      if (agentId && agentId.trim() !== "") {
        try {
          const agentData = await db.query.agentsTable.findFirst({
            where: eq(agentsTable.id, agentId),
          })
          
          if (agentData) {
            agentPlatform = agentData.client || "unknown"
            isLinkedInAgent = agentPlatform === "linkedin"
            logger.info(`Agent platform detected: ${agentPlatform} for agent ${agentId}`)
          } else {
            logger.warn(`Agent not found for ID: ${agentId}, defaulting to Twitter validation`)
          }
        } catch (dbError) {
          logger.error(`Failed to lookup agent data for ${agentId}:`, dbError)
          logger.warn("Defaulting to Twitter validation due to database error")
        }
      } else {
        logger.info("No agentId provided, defaulting to Twitter validation for test generation")
      }

      // Create dynamic schema based on agent type 
      const dynamicSchema = isLinkedInAgent 
        ? CharacterFileSchema.omit({ messageExamples: true }).extend({
            messageExamples: z.array(z.array(z.any())).min(0, "Message examples can be empty for LinkedIn agents"),
          })
        : CharacterFileSchema

      logger.info(`Using ${isLinkedInAgent ? 'LinkedIn' : 'Twitter'} validation schema for reply generation for agent ${agentId}`)

      // Security: Validate input structure to prevent runtime errors
      const validationResult = dynamicSchema.safeParse(characterFile)
      if (!validationResult.success) {
        const errorMessages = validationResult.error.errors.map((e) => e.message).join(", ")
        logger.error(`Reply validation failed for ${agentPlatform} agent ${agentId}:`, {
          errors: errorMessages,
          messageExamplesLength: characterFile.messageExamples?.length || 0,
          isLinkedInAgent,
          agentPlatform
        })
        throw new Error(`Invalid character file structure: ${errorMessages}`)
      }

      if (n <= 0) {
        throw new Error("Number of replies must be positive")
      }

      // Security: Enforce resource limits to prevent exhaustion attacks
      if (n > CONFIG.postGeneration.maxRepliesPerRequest) {
        throw new Error(
          `Request too large: maximum ${CONFIG.postGeneration.maxRepliesPerRequest} replies per request (requested: ${n})`,
        )
      }

      // Calculate character limits - add some buffer to prevent consistent failures
      const minLength = typicalReplyLength ? Math.max(20, typicalReplyLength[0] * 4) : 60
      const maxLength = typicalReplyLength ? Math.min(250, typicalReplyLength[1] * 4 + 20) : 200
      const model = "anthropic"

      logger.info(
        `Generating ${n} replies using ${model} (${minLength}-${maxLength} chars) with ${CONFIG.postGeneration.parallelGenerations} parallel generations`,
      )

      const generatedReplies: GeneratedReply[] = []
      const postScenarios = generateRandomPostScenarios(characterFile)
      const parallelGenerations = CONFIG.postGeneration.parallelGenerations

      // Calculate batches for parallel processing
      const totalBatches = Math.ceil(n / parallelGenerations)

      for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
        const startIndex = batchIndex * parallelGenerations
        const endIndex = Math.min(startIndex + parallelGenerations, n)
        const batchSize = endIndex - startIndex

        logger.info(`Generating batch ${batchIndex + 1}/${totalBatches} (${batchSize} replies)`)

        // Create array of promises for this batch
        const batchPromises = Array.from({ length: batchSize }, async (_, i) => {
          const globalIndex = startIndex + i
          const selectedAdjective = getRandomElement(characterFile.adjectives)
          const selectedTopic = getRandomElement(characterFile.topics)
          const originalPost = getRandomElement(postScenarios)

          logger.info(
            `Reply ${globalIndex + 1}: Using adjective "${selectedAdjective}" responding to "${originalPost.substring(0, 50)}..."`,
          )

          const platformContext = isLinkedInAgent 
            ? "LinkedIn professional comment"
            : "social media reply"
          
          const platformGuidelines = isLinkedInAgent
            ? "Create a professional LinkedIn comment that demonstrates expertise and adds value to the conversation. Use business-appropriate language and avoid casual abbreviations or excessive emojis."
            : "Create an engaging social media reply that matches the platform's conversational tone. You can use appropriate hashtags, mentions, and emojis if they fit the persona's style."

          const prompt = `# Task: Create a ${platformContext} in the voice and style of a persona responding to a post.

**CRITICAL REQUIREMENT: Your reply MUST be between ${minLength} and ${maxLength} characters. This is absolutely mandatory.**

${platformGuidelines}

Example task outputs:
1. Replying to a post about career advice
<root>
  <thought>This person is asking for career advice, I should share something helpful based on my experience while being encouraging</thought>
  <reply>Focus on building real skills, not just collecting certifications. The market rewards problem-solvers.</reply>
</root>

2. Replying to a post about technology complexity
<root>
  <thought>They seem frustrated with technology complexity, I can relate and offer perspective from my own journey</thought>
  <reply>I felt the same way when I started. Break it down into smaller pieces - it gets easier with practice.</reply>
</root>

3. Replying to a controversial opinion
<root>
  <thought>This is a hot take but I can engage thoughtfully while sharing my perspective</thought>
  <reply>Interesting perspective! I've found it depends on how you approach it. Context matters a lot here.</reply>
</root>

# About the persona
## The persona's bio: ${characterFile.bio.join(", ")}
## The persona's backstory and background: ${characterFile.lore.join(", ")}
## The persona could be described as: ${characterFile.adjectives.join(", ")}
## The persona knows about: ${characterFile.knowledge.join(", ")}

# Reply style for the persona:
${characterFile.style.chat.join(", ")}, ${characterFile.style.all.join(", ")}

# Example conversations the persona has had:
${characterFile.messageExamples
  .map((conversation) => conversation.map((msg) => `${msg.name}: ${msg.content.text}`).join("\n"))
  .slice(0, 3)
  .join("\n\n")}

# Original post to reply to:
"${originalPost}"

Write a reply from the persona that naturally embodies their ${selectedAdjective} personality while engaging with the topic of ${selectedTopic} if relevant. The reply should feel authentic to their voice and communication style.

Focus on:
- Writing in the persona's authentic voice and style
- Naturally incorporating their '${selectedAdjective}' personality trait
- Engaging meaningfully with the original post
- Matching the tone and style of their conversation examples
- **KEEPING THE REPLY BETWEEN ${minLength} AND ${maxLength} CHARACTERS**

Do not:
- Force topics that don't fit naturally
- Be overly promotional or sales-focused
- Include hashtags unless they naturally fit
- Mention the adjective or topic directly
- Write replies longer than ${maxLength} characters or shorter than ${minLength} characters

The reply must be between ${minLength} and ${maxLength} characters. It cannot exceed ${maxLength} characters, and it cannot be less than ${minLength} characters.

Your response should be helpful, genuine, and conversational. Brief, concise statements only. The total character count MUST be between ${minLength} and ${maxLength} characters.

Your output should be formatted in JSON like this:
<root>
  <thought>Your thought process here</thought>
  <reply>Your reply text here</reply>
</root>

The "reply" field should be the actual reply you want to send.
The "thought" field should explain your thinking and how you're embodying the ${selectedAdjective} trait.
Your response should ONLY contain the XML block.`

          const replyResponseSchema = z.object({
            thought: z.string(),
            reply: z.string(),
          })

          const replyResponse = await callLLM<z.infer<typeof replyResponseSchema>>(prompt, {
            apiKey: ANTHROPIC_KEY,
            maxTokens: 2000,
            zodSchema: replyResponseSchema,
            maxTimeout: 180000,
          })

          if (!replyResponse) {
            logger.error(`[Generate Replies] Couldn't generate reply ${globalIndex + 1}`)
            return null
          }

          // Check character limits
          if (replyResponse.reply.length < minLength || replyResponse.reply.length > maxLength) {
            logger.error(
              `[Generate Replies] Reply ${globalIndex + 1} length ${replyResponse.reply.length} outside bounds (${minLength}-${maxLength})`,
            )
            return null
          }

          logger.info(`Successfully generated reply ${globalIndex + 1}`)

          return {
            originalPost,
            reply: replyResponse.reply,
            thought: replyResponse.thought,
            selectedAdjective,
            selectedTopic,
          }
        })

        // Execute batch in parallel and collect results
        const batchResults = await Promise.all(batchPromises)

        // Filter out null results and add to generatedReplies
        const successfulReplies = batchResults.filter(
          (result) => result !== null,
        ) as GeneratedReply[]
        generatedReplies.push(...successfulReplies)
      }

      // Save replies as memories if agentId is provided (per memories.md spec)
      if (agentId && agentId.trim() !== "") {
        await this.saveRepliesAsMemories(generatedReplies, agentId)
        // Also save replies to display table for frontend refinement page
        await this.saveRepliesToDisplayTable(generatedReplies, agentId)
      } else {
        logger.info(`Skipping memory storage - no agentId provided (test generation)`)
      }

      logger.info(
        `Reply generation completed: ${generatedReplies.length}/${n} successful (using ${parallelGenerations} parallel generations)`,
      )

      return generatedReplies
    } catch (error) {
      logger.error(`[Generate Replies] Error generating replies: ${error}`)

      // Distinguish between critical errors (should be propagated) and recoverable errors
      if (error instanceof Error) {
        // Critical errors that should be propagated to caller
        if (
          error.message.includes("Request too large") ||
          error.message.includes("Character file is required") ||
          error.message.includes("Number of replies must be positive")
        ) {
          throw error
        }

        // Network/API errors that might be transient - also propagate
        if (
          error.message.includes("timeout") ||
          error.message.includes("network") ||
          error.message.includes("API")
        ) {
          throw new Error(`Reply generation failed: ${error.message}`)
        }
      }

      // For other errors, log but propagate with context
      throw new Error(`Reply generation failed with unexpected error: ${error}`)
    }
  }

  private async saveRepliesAsMemories(replies: GeneratedReply[], agentId: string): Promise<void> {
    try {
      logger.info(`Saving ${replies.length} onboarding replies as memories`)

      // Get agent data to retrieve userId and platform
      const agentData = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      })

      if (!agentData) {
        logger.error(`Agent not found for ID: ${agentId}`)
        return
      }

      // Use agent's client as platform (twitter or linkedin)
      const platform = agentData.client

      const batchTimestamp = Date.now()
      const memoryPromises = replies.map(async (reply, index) => {
        // Create hierarchical context ID as per memories.md
        const contextId = `onboarding_reply_${batchTimestamp}_${index}`

        return this.memoryAdapter.createMemory({
          agentId,
          type: "interaction", // Memory type for replies and interactions
          content: {
            text: reply.reply,
          },
          context: {
            id: contextId,
            platform: platform,
            type: "conversation", // Context type for reply-based content
            metadata: {
              // Conversation context metadata
              topic: reply.selectedTopic,
              adjective: reply.selectedAdjective,
              phase: "onboarding",
              contentType: "reply",
              replyingTo: reply.originalPost,
              generationBatch: batchTimestamp,

              // Hierarchical context information (following memories.md structure)
              contextHierarchy: [
                platform, // Platform level
                `topic_${reply.selectedTopic}_${platform}`, // Topic context with platform
                contextId, // Specific context ID
              ],

              // Context relationships
              relatedContexts: {
                platformContext: platform,
                topicContext: `topic_${reply.selectedTopic}_${platform}`,
                phaseContext: "onboarding_generation",
                conversationContext: `reply_to_${reply.originalPost}`,
              },
            },
          },
          metadata: {
            // Core generation metadata
            thought: reply.thought,
            selectedAdjective: reply.selectedAdjective,
            selectedTopic: reply.selectedTopic,
            replyingTo: reply.originalPost, // Assuming originalPost is the post being replied to
            source: "onboarding_generation",
            generationType: "reply",
            actionType: "reply",
            platform: "twitter",
            phase: "onboarding",

            // Content analysis metadata
            contentLength: reply.reply.length,
            wordCount: reply.reply.split(" ").length,
            hasHashtags: reply.reply.includes("#"),
            hasMentions: reply.reply.includes("@"),
            hasLinks: reply.reply.includes("http"),
            hasEmojis:
              /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u.test(
                reply.reply,
              ),
            hasQuestions: reply.reply.includes("?"),
            hasExclamations: reply.reply.includes("!"),

            // Temporal metadata
            timeOfDay: new Date().getHours(),
            dayOfWeek: new Date().getDay(),
            batchTimestamp,
            replyIndex: index,
            totalReplies: replies.length,
          },

          // RIGOROUS COMPLIANCE WITH MEMORIES.MD SPECIFICATION

          // Platform and context fields (exactly as specified)
          platformId: platform, // Set to agent's platform (twitter/linkedin)
          parentId: undefined, // Could be set to parent tweet ID in real scenarios
          userId: agentData.userId ? String(agentData.userId) : undefined, // Convert UUID to string, handle null

          // Initial scoring (supported by MemoryCreateOptions)
          importance: 1.4, // 0.1 to 5.0, affects retrieval priority - slightly lower than posts

          // Enable embedding generation for semantic search
          generateEmbedding: true,
        })
      })

      const results = await Promise.allSettled(memoryPromises)

      // Log results
      const successful = results.filter((r) => r.status === "fulfilled").length
      const failed = results.filter((r) => r.status === "rejected").length

      logger.info(`Memory storage results: ${successful} successful, ${failed} failed`)

      if (failed > 0) {
        const errors = results
          .filter((r) => r.status === "rejected")
          .map((r) => (r as PromiseRejectedResult).reason)
        logger.error("Memory storage errors:", errors)
      }

      logger.info(`Successfully saved ${successful} onboarding replies as memories`)
    } catch (error) {
      logger.error("Error saving replies as memories:", error)
      // Don't throw - memory saving shouldn't fail the generation process
    }
  }

  /**
   * Save replies to postFeedbackDisplayTable for frontend display
   */
  private async saveRepliesToDisplayTable(replies: GeneratedReply[], agentId: string): Promise<void> {
    try {
      logger.info(`Saving ${replies.length} replies to postFeedbackDisplayTable for frontend display`)

      // Get agent data to retrieve userId and characterId
      const agentData = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      })

      if (!agentData) {
        logger.error(`Agent not found for ID: ${agentId}`)
        return
      }

      if (!agentData.characterId) {
        logger.error(`No characterId found for agent: ${agentId}`)
        return
      }

      // Prepare replies for insertion
      const repliesToInsert = replies.map((reply) => ({
        userId: agentData.userId!,
        characterId: agentData.characterId!,
        type: "reply" as const,
        replyingTo: reply.originalPost,
        post: reply.reply,
        thought: reply.thought,
        selectedAdjective: reply.selectedAdjective,
        topic: reply.selectedTopic,
      }))

      // Insert new replies
      const { postFeedbackDisplayTable } = await import("@squib/db")
      await db.insert(postFeedbackDisplayTable).values(repliesToInsert)

      logger.info(`Successfully saved ${replies.length} replies to postFeedbackDisplayTable`)
    } catch (error) {
      logger.error("Error saving replies to display table:", error)
      throw error
    }
  }
}
