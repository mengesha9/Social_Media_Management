import z from "zod"
import logger from "@squib/logger"
import callLLM from "@squib/llm"
import { ANTHROPIC_KEY } from "../index"
import { MemoryAdapter } from "../memory/MemoryAdapter"
import { agentsTable, db, eq } from "@squib/db"
import { CONFIG } from "../config"

type GeneratedPost = {
  post: string
  thought: string
  imagePrompt?: string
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

export class OnboardingPostGenerationService {
  private memoryAdapter: MemoryAdapter

  constructor() {
    this.memoryAdapter = new MemoryAdapter()
  }

  async generatePosts(
    characterFile: CharacterFile,
    n: number,
    typicalPostLength?: [number, number],
    agentId?: string,
  ): Promise<GeneratedPost[]> {
    try {
      // Check if this is a LinkedIn agent to allow empty message examples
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

      logger.info(`Using ${isLinkedInAgent ? 'LinkedIn' : 'Twitter'} validation schema for agent ${agentId}`)

      // Security: Validate input structure to prevent runtime errors
      const validationResult = dynamicSchema.safeParse(characterFile)
      if (!validationResult.success) {
        const errorMessages = validationResult.error.errors.map((e) => e.message).join(", ")
        logger.error(`Validation failed for ${agentPlatform} agent ${agentId}:`, {
          errors: errorMessages,
          messageExamplesLength: characterFile.messageExamples?.length || 0,
          isLinkedInAgent,
          agentPlatform
        })
        throw new Error(`Invalid character file structure: ${errorMessages}`)
      }

      // Security: Enforce resource limits to prevent exhaustion attacks
      if (n <= 0) {
        throw new Error("Number of posts must be positive")
      }

      if (n > CONFIG.postGeneration.maxPostsPerRequest) {
        throw new Error(
          `Request too large: maximum ${CONFIG.postGeneration.maxPostsPerRequest} posts per request (requested: ${n})`,
        )
      }

      logger.info(
        `Generating ${n} posts for onboarding (max allowed: ${CONFIG.postGeneration.maxPostsPerRequest})`,
      )

      // Calculate batches for parallel processing
      const batchSize = CONFIG.postGeneration.parallelGenerations
      const batches = Math.ceil(n / batchSize)
      const allPosts: GeneratedPost[] = []

      for (let i = 0; i < batches; i++) {
        const remainingPosts = n - allPosts.length
        const currentBatchSize = Math.min(batchSize, remainingPosts)

        const batchPromises = Array.from({ length: currentBatchSize }, () =>
          this.generateSinglePost(characterFile, typicalPostLength),
        )

        const batchResults = await Promise.allSettled(batchPromises)

        for (const result of batchResults) {
          if (result.status === "fulfilled") {
            allPosts.push(result.value)
          } else {
            logger.error("Failed to generate post:", result.reason)
          }
        }
      }

      // Save posts as memories if agentId is provided (per memories.md spec)
      if (agentId && agentId.trim() !== "") {
        await this.savePostsAsMemories(allPosts, agentId)
        // Also save posts to display table for frontend refinement page
        await this.savePostsToDisplayTable(allPosts, agentId)
      } else {
        logger.info(`Skipping memory storage - no agentId provided (test generation)`)
      }

      logger.info(`Successfully generated ${allPosts.length} posts`)
      return allPosts
    } catch (error) {
      logger.error("Error in post generation:", error)
      throw error
    }
  }

  private async generateSinglePost(
    characterFile: CharacterFile,
    typicalPostLength?: [number, number],
  ): Promise<GeneratedPost> {
    const selectedAdjective = this.getRandomElement(characterFile.adjectives)
    const selectedTopic = this.getRandomElement(characterFile.topics)

    const postLengthGuide = typicalPostLength
      ? `The post should be roughly ${typicalPostLength[0]}-${typicalPostLength[1]} characters long.`
      : "The post should be a typical social media post length."

    const prompt = `
You are creating a social media post for a character with the following characteristics:

BIO: ${characterFile.bio.join(" ")}

LORE: ${characterFile.lore.join(" ")}

KNOWLEDGE AREAS: ${characterFile.knowledge.join(", ")}

STYLE EXAMPLES: ${characterFile.postExamples.join("\n")}

STYLE GUIDELINES: ${characterFile.style.post.join(", ")}

TOPIC: ${selectedTopic}
ADJECTIVE TO EMBODY: ${selectedAdjective}

Create a post that:
1. Embodies the "${selectedAdjective}" adjective
2. Relates to the topic "${selectedTopic}"
3. Matches the character's style and voice
4. ${postLengthGuide}

Also provide:
- A brief thought process explaining why you chose this approach
- An image prompt that would accompany this post (optional)

Respond in JSON format:
{
  "post": "the actual post content",
  "thought": "your thought process",
  "imagePrompt": "description for image (optional)"
}
    `

    const schema = z.object({
      post: z.string(),
      thought: z.string(),
      imagePrompt: z.string().optional(),
    })

    const response = (await callLLM(prompt, {
      provider: "anthropic",
      modelSize: "medium",
      apiKey: ANTHROPIC_KEY,
      zodSchema: schema,
    })) as z.infer<typeof schema>

    return {
      post: response.post,
      thought: response.thought,
      imagePrompt: response.imagePrompt,
      selectedAdjective,
      selectedTopic,
    }
  }

  private getRandomElement<T>(array: T[]): T {
    return array[Math.floor(Math.random() * array.length)]
  }

  private async savePostsAsMemories(posts: GeneratedPost[], agentId: string): Promise<void> {
    try {
      logger.info(`Saving ${posts.length} onboarding posts as memories`)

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
      const memoryPromises = posts.map(async (post, index) => {
        // Create hierarchical context ID as per memories.md
        const contextId = `onboarding_post_${batchTimestamp}_${index}`

        return this.memoryAdapter.createMemory({
          agentId,
          type: "post", // Memory type for generated original content
          content: {
            text: post.post,
          },
          context: {
            id: contextId,
            platform: platform,
            type: "topic", // Context type for topic-based content
            metadata: {
              // Topic context metadata
              topic: post.selectedTopic,
              adjective: post.selectedAdjective,
              phase: "onboarding",
              contentType: "original_post",
              generationBatch: batchTimestamp,

              // Hierarchical context information (following memories.md structure)
              contextHierarchy: [
                platform, // Platform level
                `topic_${post.selectedTopic}_${platform}`, // Topic context with platform
                contextId, // Specific context ID
              ],

              // Context relationships
              relatedContexts: {
                platformContext: platform,
                topicContext: `topic_${post.selectedTopic}_${platform}`,
                phaseContext: "onboarding_generation",
              },
            },
          },
          metadata: {
            // Core generation metadata
            thought: post.thought,
            selectedAdjective: post.selectedAdjective,
            selectedTopic: post.selectedTopic,
            imagePrompt: post.imagePrompt,
            source: "onboarding_generation",
            generationType: "post",
            actionType: "post",
            platform: platform, // Use dynamic platform instead of hardcoded "twitter"
            phase: "onboarding",

            // Content analysis metadata
            contentLength: post.post.length,
            wordCount: post.post.split(" ").length,
            hasHashtags: post.post.includes("#"),
            hasMentions: post.post.includes("@"),
            hasLinks: post.post.includes("http"),
            hasEmojis:
              /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u.test(
                post.post,
              ),
            hasQuestions: post.post.includes("?"),
            hasExclamations: post.post.includes("!"),

            // Temporal metadata
            timeOfDay: new Date().getHours(),
            dayOfWeek: new Date().getDay(),
            batchTimestamp,
            postIndex: index,
            totalPosts: posts.length,
          },

          // RIGOROUS COMPLIANCE WITH MEMORIES.MD SPECIFICATION

          // Platform and context fields (exactly as specified)
          platformId: platform, // Set to agent's platform (twitter/linkedin)
          parentId: undefined, // No parent for original posts
          userId: agentData.userId ? String(agentData.userId) : undefined, // Convert UUID to string, handle null

          // Initial scoring (supported by MemoryCreateOptions)
          importance: 1.5, // 0.1 to 5.0, affects retrieval priority - higher for onboarding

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

      logger.info(`Successfully saved ${successful} onboarding posts as memories`)
    } catch (error) {
      logger.error("Error saving posts as memories:", error)
      // Don't throw - memory saving shouldn't fail the generation process
    }
  }

  /**
   * Save posts to postFeedbackDisplayTable for frontend display
   */
  private async savePostsToDisplayTable(posts: GeneratedPost[], agentId: string): Promise<void> {
    try {
      logger.info(`Saving ${posts.length} posts to postFeedbackDisplayTable for frontend display`)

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

      // Delete existing display posts for this character (clean slate for refinement)
      const { postFeedbackDisplayTable } = await import("@squib/db")
      await db.delete(postFeedbackDisplayTable).where(eq(postFeedbackDisplayTable.characterId, agentData.characterId))

      // Prepare posts for insertion
      const postsToInsert = posts.map((post) => ({
        userId: agentData.userId!,
        characterId: agentData.characterId!,
        type: "post" as const,
        replyingTo: null,
        post: post.post,
        thought: post.thought,
        selectedAdjective: post.selectedAdjective,
        topic: post.selectedTopic,
      }))

      // Insert new posts
      await db.insert(postFeedbackDisplayTable).values(postsToInsert)

      logger.info(`Successfully saved ${posts.length} posts to postFeedbackDisplayTable`)
    } catch (error) {
      logger.error("Error saving posts to display table:", error)
      throw error
    }
  }
}
