import { agentsTable, db, eq } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import z from "zod"
import { CONFIG } from "../config"
import { ANTHROPIC_KEY } from "../index"
import { MemoryAdapter } from "../memory/MemoryAdapter"
import { FullAgent } from "../types/agent"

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
    agentData: FullAgent,
    n: number,
    typicalPostLength?: [number, number],
    progressCallback?: (progress: number) => Promise<void>,
  ): Promise<GeneratedPost[]> {
    try {
      // Security: Enforce resource limits to prevent exhaustion attacks
      if (n <= 0) {
        throw new Error("Number of posts must be positive")
      }

      if (n > CONFIG.postGeneration.maxPostsPerRequest) {
        throw new Error(
          `Request too large: maximum ${CONFIG.postGeneration.maxPostsPerRequest} posts per request (requested: ${n})`,
        )
      }

      // Calculate batches for parallel processing
      const batchSize = CONFIG.postGeneration.parallelGenerations
      const batches = Math.ceil(n / batchSize)
      const allPosts: GeneratedPost[] = []

      for (let i = 0; i < batches; i++) {
        const remainingPosts = n - allPosts.length
        const currentBatchSize = Math.min(batchSize, remainingPosts)

        const batchPromises = Array.from({ length: currentBatchSize }, () =>
          this.generateSinglePost(characterFile, agentData, typicalPostLength),
        )

        const batchResults = await Promise.allSettled(batchPromises)

        for (const result of batchResults) {
          if (result.status === "fulfilled") {
            allPosts.push(result.value)
          } else {
            logger.error("Failed to generate post:", result.reason)
          }
        }

        // Update progress after each batch completes
        if (progressCallback) {
          try {
            const batchProgress = (i + 1) / batches
            await progressCallback(batchProgress)
          } catch (error) {
            // Don't let progress callback errors stop post generation
            logger.error("Progress callback failed:", error)
          }
        }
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
    agentData: { name: string; client: string },
    typicalPostLength?: [number, number],
  ): Promise<GeneratedPost> {
    const selectedAdjective = this.getRandomElement(characterFile.adjectives)
    const selectedTopic = this.getRandomElement(characterFile.topics)
    const prompt = `
You are ${agentData.name}, creating a ${agentData.client} post that reflects your unique voice and perspective.

<character>
<bio>${characterFile.bio.join(" ")}</bio>
<lore>${characterFile.lore.join(" ")}</lore>
<topics>${characterFile.topics.join(" ")}</topics>
<adjectives>${characterFile.adjectives.join(" ")}</adjectives>
<style_guidelines>${characterFile.style.post.join(" ")}</style_guidelines>
</character>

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
${
  agentData.client === "reddit"
    ? `
4. REDDIT-SPECIFIC REQUIREMENTS:
   - Write like an authentic community member, NOT an influencer
   - NO hashtags or emojis
   - Use natural, conversational language with contractions
   - No marketing language or calls to action
   - No asterisks, bullet points, or formal formatting
   - Keep it casual like you're talking to a friend
   - Share genuine thoughts or experiences, not promotional content
   - Length: 150-300 characters max`
    : ""
}

Also provide:
- An image prompt that would accompany this post (optional)

Respond in JSON format:
{
  "post": "the actual post content",
  "imagePrompt": "description for image (optional)"
}
    `

    const schema = z.object({
      post: z.string(),
      imagePrompt: z.string().optional(),
    })

    const response = (await callLLM(prompt, {
      provider: "anthropic",
      modelSize: "medium",
      apiKey: ANTHROPIC_KEY,
      maxTimeout: 60000, // 60 second timeout per post generation
      zodSchema: schema,
    })) as z.infer<typeof schema>

    return {
      post: response.post,
      thought: "", // Keep empty for backward compatibility
      imagePrompt: response.imagePrompt,
      selectedAdjective,
      selectedTopic,
    }
  }

  private getRandomElement<T>(array: T[]): T {
    return array[Math.floor(Math.random() * array.length)]
  }

  async savePostsAsMemories(posts: GeneratedPost[], agentId: string): Promise<void> {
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
        action: "interaction",
        content: post.post,
        platform: platform,
        context: {
          topic: post.selectedTopic,
          adjective: post.selectedAdjective,
          thought: post.thought,
          reasoning: post.thought,
          userContent: post.post,
        },
      })
    })

    const results = await Promise.allSettled(memoryPromises)

    // Log results
    const successful = results.filter((r) => r.status === "fulfilled").length
    const failed = results.filter((r) => r.status === "rejected").length

    if (failed > 0) {
      const errors = results
        .filter((r) => r.status === "rejected")
        .map((r) => (r as PromiseRejectedResult).reason)
      logger.error("Memory storage errors:", errors)
    }

    logger.info(`Successfully saved ${successful} onboarding posts as memories`)
  }

  /**
   * Save posts to postFeedbackDisplayTable for frontend display
   */
  async savePostsToDisplayTable(posts: GeneratedPost[], agentId: string): Promise<void> {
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

      // Note: Cleanup is now handled by the main endpoint before calling this method
      const { postFeedbackDisplayTable } = await import("@squib/db")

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
        agentId: agentId,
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
