import {
  agentsTable,
  and,
  db,
  eq,
  ImageSummary,
  imageUploadsTable,
  InferSelectModel,
  isNotNull,
  onboardingTable,
  videoUploadsTable,
} from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { randomUUID } from "crypto"
import z from "zod"
import { agentManager } from "../index"
import { MemoryAdapter } from "../memory/MemoryAdapter"
import { getMediaContentContext } from "../utils/mediaContext"
import { CharacterFile } from "./client"

export interface PostGenerationResult {
  id: string
  post: string
  thought: string
  topic: string
  selectedAdjective: string
  platform: "twitter" | "linkedin" | "reddit"
  memoryId?: string
  imageData?: Array<{ url: string; summary: ImageSummary; imageId: string }>
}

export class CreationPostGenerationService {
  private memoryAdapter: MemoryAdapter

  constructor() {
    this.memoryAdapter = new MemoryAdapter()
  }

  /**
   * Generate posts for a given character file and agent during creation
   */
  async generatePosts(
    characterFile: CharacterFile,
    agentId: string,
    count: number = 12,
    platform: "twitter" | "linkedin" | "reddit" = "twitter",
    progressCallback?: (progress: number) => Promise<void>,
  ): Promise<PostGenerationResult[]> {
    try {
      logger.info(`Generating ${count} ${platform} posts for agent ${agentId} during creation`)

      const results: PostGenerationResult[] = []

      // Get agent and character data
      const agent = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      })

      if (!agent) {
        throw new Error(`Agent ${agentId} not found`)
      }

      // Get onboarding data for user context
      const onboarding = await db.query.onboardingTable.findFirst({
        where: eq(onboardingTable.agentId, agentId),
      })

      // Track generated posts for deduplication within the batch
      const generatedContents: string[] = []

      // Generate posts one by one to ensure variety
      for (let i = 0; i < count; i++) {
        try {
          // Update progress at the start of each post generation
          if (progressCallback) {
            const progress = i / count
            logger.info(
              `[CreationPostGenerationService] Updating progress before post ${i + 1}/${count}: ${(progress * 100).toFixed(1)}%`,
            )
            await progressCallback(progress)
          }

          const result = await this.generateSinglePost(
            characterFile,
            agentId,
            platform,
            agent.characterId || undefined,
            onboarding?.userId,
            generatedContents,
          )
          results.push(result)
          generatedContents.push(result.post)

          // Update progress after successful generation
          if (progressCallback) {
            const progress = (i + 1) / count
            logger.info(
              `[CreationPostGenerationService] Updating progress after post ${i + 1}/${count}: ${(progress * 100).toFixed(1)}%`,
            )
            await progressCallback(progress)
          }

          // Add a small delay between generations to avoid overwhelming the LLM
          if (i < count - 1) {
            await new Promise((resolve) => setTimeout(resolve, 1000))
          }
        } catch (error) {
          logger.error(`Failed to generate post ${i + 1}:`, error)
          // Continue generating other posts even if one fails
        }
      }

      logger.info(`Successfully generated ${results.length} posts for agent ${agentId}`)
      return results
    } catch (error) {
      logger.error("Failed to generate posts:", error)
      throw error
    }
  }

  /**
   * Generate a single post
   */
  private async generateSinglePost(
    characterFile: CharacterFile,
    agentId: string,
    platform: "twitter" | "linkedin" | "reddit",
    characterId?: string,
    userId?: string,
    recentPosts?: string[],
  ): Promise<PostGenerationResult> {
    // Select random topic and adjective
    const selectedTopic =
      characterFile.topics?.[Math.floor(Math.random() * characterFile.topics.length)] || "general"
    const selectedAdjective =
      characterFile.adjectives?.[Math.floor(Math.random() * characterFile.adjectives.length)] ||
      "engaging"

    // Get temporal learning service for memory context
    const temporalService = agentManager.getTemporalLearningService()
    const contextAwareMemoryService = temporalService.getContextAwareMemoryService()

    // Build memory context
    const memoryContext = {
      platform,
      actionType: "post" as const,
      agentId,
      characterId,
      topic: selectedTopic,
      adjective: selectedAdjective,
    }

    // Get categorized memories
    const memoryResponse = await contextAwareMemoryService.getDefaultMemoryContext(memoryContext)

    // Get media context (video and image summaries)
    const { combinedContext: mediaContext } = await getMediaContentContext(agentId)

    // Define post schema
    const postSchema = z.object({
      post: z.string(),
      thought: z.string(),
    })

    // Get length constraints from character file
    // Use character's post length constraints if available, otherwise use defaults
    const postLengthConstraints = characterFile.postLengthConstraints || {
      min: platform === "twitter" ? 60 : 150,
      max: platform === "twitter" ? 280 : 3000,
    }
    const minLength = postLengthConstraints.min
    const maxLength = postLengthConstraints.max

    logger.info(
      `[CreationPostGenerationService] Using post length constraints for ${platform} example posts: min=${minLength}, max=${maxLength} (from character: ${!!characterFile.postLengthConstraints})`,
    )
    logger.info(
      `[CreationPostGenerationService] Recent posts for deduplication: ${recentPosts?.length || 0}`,
    )

    // Retry logic for post generation with length constraints
    const maxRetries = 3
    let retryCount = 0
    let postContent = ""
    let thought = ""
    let lastError: Error | null = null

    while (retryCount < maxRetries) {
      try {
        // Build prompt with retry-specific guidance
        const prompt = this.buildPostGenerationPrompt(
          characterFile,
          selectedTopic,
          selectedAdjective,
          platform,
          minLength,
          maxLength,
          memoryResponse.categorizedMemories,
          retryCount > 0 ? postContent.length : undefined, // Pass previous length on retry
          mediaContext, // Pass media context (video and image summaries)
          recentPosts,
        )

        // Generate post
        const response = await callLLM<z.infer<typeof postSchema>>(prompt, {
          apiKey: process.env.CEREBRAS_API_KEY!,
          provider: "cerebras",
          modelSize: "large",
          maxTokens: 6000,
          maxTimeout: 30000,
          temperature: 0.8,
          zodSchema: postSchema,
        })

        if (!response || !response.post || !response.thought) {
          throw new Error("Invalid response from LLM")
        }

        postContent = response.post.trim()
        thought = response.thought.trim()

        // Validate post length is within constraints (with 20% tolerance for creation)
        const tolerance = 0.2
        const minWithTolerance = minLength * (1 - tolerance)
        const maxWithTolerance = maxLength * (1 + tolerance)

        if (postContent.length >= minWithTolerance && postContent.length <= maxWithTolerance) {
          // Success!
          logger.info(
            `[CreationPostGenerationService] Generated post with ${postContent.length} chars (target: ${minLength}-${maxLength})`,
          )
          break
        } else {
          retryCount++
          logger.warn(
            `[CreationPostGenerationService] Post length (${postContent.length}) outside range (${minWithTolerance.toFixed(0)}-${maxWithTolerance.toFixed(0)}). Retry ${retryCount}/${maxRetries}`,
          )

          if (retryCount >= maxRetries) {
            logger.warn(
              `[CreationPostGenerationService] Max retries reached. Using post anyway (${postContent.length} chars)`,
            )
            // Use the post anyway - it's better than failing creation
            break
          }

          // Add a small delay before retrying
          await new Promise((resolve) => setTimeout(resolve, 1000))
        }
      } catch (error) {
        retryCount++
        lastError = error as Error
        logger.error(
          `[CreationPostGenerationService] Error generating post (attempt ${retryCount}/${maxRetries}):`,
          error,
        )

        if (retryCount >= maxRetries) {
          throw new Error(
            `Failed to generate post after ${maxRetries} attempts: ${lastError?.message}`,
          )
        }

        // Add a small delay before retrying
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }

    // Create memory for the generated post
    const memoryId = await this.createPostMemory(
      agentId,
      postContent,
      thought,
      selectedTopic,
      selectedAdjective,
      platform,
      characterId,
      userId,
    )

    return {
      id: randomUUID(),
      post: postContent,
      thought: thought,
      topic: selectedTopic,
      selectedAdjective,
      platform,
      memoryId,
    }
  }

  /**
   * Build prompt for post generation
   */
  private buildPostGenerationPrompt(
    characterFile: CharacterFile,
    selectedTopic: string,
    selectedAdjective: string,
    platform: "twitter" | "linkedin" | "reddit",
    minLength: number,
    maxLength: number,
    categorizedMemories: any,
    previousLength?: number,
    mediaContext?: string | null,
    recentPosts?: string[],
  ): string {
    const bioText = Array.isArray(characterFile.bio)
      ? characterFile.bio.join(" ")
      : characterFile.bio
    const loreText = characterFile.lore?.join(" ") || ""
    const postExamples = characterFile.postExamples?.slice(0, 5).join("\n- ") || ""
    const styleAll = characterFile.style?.all?.join(", ") || ""
    const stylePost = characterFile.style?.post?.join(", ") || ""

    // Build memory context sections
    const contextSections: string[] = []

    if (categorizedMemories.successfulExamples?.length > 0) {
      const examples = categorizedMemories.successfulExamples
        .slice(0, 3)
        .map((m: any) => `- ${m.content.text || m.metadata?.postContent || ""}`)
        .join("\n")
      contextSections.push(`<successful_examples>\n${examples}\n</successful_examples>`)
    }

    if (categorizedMemories.constraints?.length > 0) {
      const constraints = categorizedMemories.constraints
        .slice(0, 5)
        .map((m: any) => {
          const reason = (m.feedback?.reason || "Avoid this pattern").toUpperCase()
          const keywords =
            Array.isArray(m.feedback?.keywords) && m.feedback.keywords.length > 0
              ? ` (KEYWORDS: ${m.feedback.keywords.join(", ")})`
              : ""
          return `- HARD AVOID: ${reason}${keywords}`
        })
        .join("\n")
      contextSections.push(`<constraints>\n${constraints}\n</constraints>`)
    }

    // Add retry-specific guidance
    const retryGuidance =
      previousLength !== undefined
        ? `\n\n<retry_guidance>
Your previous attempt was ${previousLength} characters, which was ${
            previousLength > maxLength ? "TOO LONG" : "TOO SHORT"
          }.
TARGET: ${minLength}-${maxLength} characters
${
  previousLength > maxLength
    ? `- Make it SHORTER and more concise
- Cut unnecessary words and details
- Aim for around ${Math.floor(maxLength * 0.9)} characters`
    : `- Make it LONGER with more detail
- Add context or examples
- Aim for around ${Math.floor(minLength * 1.1)} characters`
}
</retry_guidance>`
        : ""

    // Add media context if available (image and video summaries)
    const mediaSection = mediaContext
      ? `\n<media_context>
The user has uploaded media content that reflects their interests and style:
${mediaContext}
You can reference these themes to create more authentic, personalized content.
</media_context>`
      : ""

    return `You are an AI agent, creating a ${platform} post that reflects your unique voice and perspective.

<character>
<bio>${bioText}</bio>
<lore>${loreText}</lore>
<topics>${characterFile.topics?.join(", ") || selectedTopic}</topics>
<adjectives>${characterFile.adjectives?.join(", ") || selectedAdjective}</adjectives>
<style_guidelines>${styleAll} ${stylePost}</style_guidelines>
</character>

<post_examples>
${postExamples}
</post_examples>

${contextSections.join("\n\n")}
${mediaSection}
${
  recentPosts && recentPosts.length > 0
    ? `\n<recent_posts>
These are your most recent posts. CRITICAL: You must NOT repeat these hooks, structures, or angles:
${recentPosts.map((post, i) => `${i + 1}. "${post}"`).join("\n")}
</recent_posts>`
    : ""
}
<task>
Create a ${platform} post about "${selectedTopic}" with a ${selectedAdjective} tone/perspective.
</task>

<requirements>
- Write in the character's authentic voice
- CRITICAL: Length MUST be ${minLength}-${maxLength} characters (including spaces and punctuation)
- Be engaging and true to the character
- CRITICAL: You must NOT use the same opening hook, sentence structure, or topic angle as posts in <recent_posts>. Your new post must be distinct.
- ${
      platform === "linkedin"
        ? "Professional tone appropriate for LinkedIn"
        : platform === "reddit"
          ? "Casual Reddit style: authentic community member tone, NO hashtags, NO emojis, conversational like you're talking to real people"
          : "Casual and engaging for Twitter"
    }
- First think about what you want to communicate, then write the post
- DO NOT copy the example posts
${
  platform === "reddit"
    ? `
- Reddit-specific rules:
  * Write like a human community member, not an influencer
  * No marketing language or calls to action
  * Use natural contractions and casual phrasing
  * No asterisks, hyphens in unusual places, or formal bullet points
  * Focus on sharing genuine thoughts or experiences
  * Keep it conversational - imagine replying to a friend`
    : ""
}
</requirements>${retryGuidance}

Respond with your thought process and the final post.`
  }

  /**
   * Create a memory for the generated post
   */
  private async createPostMemory(
    agentId: string,
    post: string,
    thought: string,
    topic: string,
    adjective: string,
    platform: "twitter" | "linkedin" | "reddit",
    characterId?: string,
    userId?: string,
  ): Promise<string> {
    try {
      const memoryId = await this.memoryAdapter.createMemory({
        agentId,
        action: "post",
        content: `Generated ${platform} post during creation: "${post}"`,
        context: {
          topic: topic,
          adjective: adjective,
          thought: thought,
          reasoning: thought,
          userContent: post,
        },
        platform: platform,
        tags: ["creation", "post", platform],
        generateEmbedding: true,
      })

      return memoryId
    } catch (error) {
      logger.error("Failed to create post memory:", error)
      return ""
    }
  }

  /**
   * Get available images for autonomous image selection
   */
  async getAvailableImages(agentId: string): Promise<InferSelectModel<typeof imageUploadsTable>[]> {
    try {
      const images = await db.query.imageUploadsTable.findMany({
        where: and(
          eq(imageUploadsTable.agentId, agentId),
          eq(imageUploadsTable.canUse, true),
          isNotNull(imageUploadsTable.ai_summary),
        ),
      })
      return images
    } catch (error) {
      logger.error("Failed to get available images:", error)
      return []
    }
  }

  /**
   * Get available videos for autonomous video selection
   */
  async getAvailableVideos(agentId: string): Promise<InferSelectModel<typeof videoUploadsTable>[]> {
    try {
      const videos = await db.query.videoUploadsTable.findMany({
        where: and(
          eq(videoUploadsTable.agentId, agentId),
          eq(videoUploadsTable.canUse, true),
          isNotNull(videoUploadsTable.ai_summary),
        ),
      })
      return videos
    } catch (error) {
      logger.error("Failed to get available videos:", error)
      return []
    }
  }
}
