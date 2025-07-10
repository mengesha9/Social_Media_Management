import { PostContent, PlatformPost } from "../PlatformClient"
import { logger } from "../../utils/logger"
import { decryptToken } from "@squib/encryption"
import { FullLinkedinAgent } from "../../types/agent"
import {
  actionsTable,
  db,
  LinkedinAgentSettings,
  LinkedInCredentials,
} from "@squib/db"
import { draftLinkedInPost, sendLinkedInTextPost } from "./utils"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { ContextManager } from "../../memory/context"
import { Memory } from "../../memory/types"
import callLLM from "@squib/llm"
import { Character } from "../../core/SigmaRuntime"
import z from "zod"

const createInitialPost = false

type UserContentInput = {
  type: "string" | "image" | "url" | "document"
  content: string
  filename?: string // For documents
  url?: string // For URLs
}

export class LinkedInPostClient {
  private postingInterval: NodeJS.Timeout | null = null
  private agentData: FullLinkedinAgent
  private agentSettings: LinkedinAgentSettings
  private credentials: LinkedInCredentials
  private isPosting: boolean = false
  private personSub: string = ""
  private isAuthenticated: boolean = false
  private memoryAdapter: MemoryAdapter | null = null
  private contextManager: ContextManager | null = null

  constructor(agentData: FullLinkedinAgent) {
    this.agentData = agentData
    this.agentSettings = agentData.settings.settings
    this.credentials = agentData.credentials.data
  }

  /**
   * Initialize the post client with user information
   */
  async initialize(personSub: string): Promise<void> {
    this.personSub = personSub
    this.isAuthenticated = true

    // Initialize memory system
    try {
      this.memoryAdapter = new MemoryAdapter()
      this.contextManager = new ContextManager()
      logger.info("Memory system initialized for LinkedIn post client")
    } catch (error) {
      logger.error("Failed to initialize memory system:", error)
      // Continue without memory system as fallback
    }
  }

  /**
   * Come up with a new linkedin post
   */
  async createPost(): Promise<PlatformPost | null> {
    this.ensureAuthenticated()
    if (this.isPosting) {
      logger.info("Skipping LinkedIn post - already posting")
      return null
    }
    this.isPosting = true

    try {
      logger.info("Creating LinkedIn post")

      const decryptedToken = decryptToken(this.credentials.accessToken)

      if (!decryptedToken) {
        throw new Error("Failed to decrypt LinkedIn access token")
      }

      const content = await this.handleCreatePost()

      if (this.agentSettings.postBehavior === "auto") {
        return sendLinkedInTextPost(content, this.personSub, decryptedToken)
      } else if (this.agentSettings.postBehavior === "approval") {
        await db.insert(actionsTable).values({
          agentId: this.agentData.id,
          client: "linkedin",
          type: "post",
          status: "pending",
          data: {
            client: "linkedin",
            type: "post",
            content: content,
          },
        })
        return null
      } else {
        logger.error(
          "Posting is disabled or behavior value is invalid, stopping client"
        )
        this.stop()
        return null
      }
    } catch (error) {
      logger.error("Failed to create LinkedIn post:", error)
      throw error
    }
  }

  // uses ai to create a post
  async handleCreatePost(userContent?: UserContentInput): Promise<string> {
    try {
      const character = this.agentData.character
      if (!character) {
        throw new Error("No character data available for agent")
      }

      // Handle non-string content types (not implemented yet)
      if (userContent && userContent.type !== "string") {
        logger.warn(`Content type "${userContent.type}" is not supported yet`)
        return ""
      }

      // Get recent posts to avoid repetition
      const contextId = `linkedin_posts_${this.agentData.id}`
      let recentPosts: Memory[] = []

      if (this.memoryAdapter) {
        try {
          const searchResult = await this.memoryAdapter.searchMemories({
            query: "recent LinkedIn posts",
            agentId: this.agentData.id,
            contextId: contextId,
            contextType: "user_interaction",
            limit: 10,
            orderBy: "recency",
          })
          recentPosts = searchResult.memories
        } catch (error) {
          logger.warn("Failed to retrieve recent posts from memory:", error)
        }
      }

      // Select topic and adjective (either random or use all for user content)
      let selectedTopic: string | null = null
      let selectedAdjective: string | null = null
      let useAllTopicsAndAdjectives = false

      if (userContent?.type === "string") {
        // User provided content - use all topics and adjectives
        useAllTopicsAndAdjectives = true
      } else {
        // Default behavior - randomly select one topic and one adjective
        if (character.topics && character.topics.length > 0) {
          selectedTopic =
            character.topics[
              Math.floor(Math.random() * character.topics.length)
            ]
        }
        if (character.adjectives && character.adjectives.length > 0) {
          selectedAdjective =
            character.adjectives[
              Math.floor(Math.random() * character.adjectives.length)
            ]
        }
      }

      // Get post length constraints
      const maxLength = character.postLengthConstraints?.max || 3000 // LinkedIn limit
      const minLength = character.postLengthConstraints?.min || 50

      const postSchema = z.object({
        post: z.string(),
        thought: z.string(),
      })

      let generatedPost: string = ""
      let thought: string = ""
      let retryCount = 0
      const maxRetries = 5
      let success = false

      // Retry logic for length validation
      while (retryCount < maxRetries && !success) {
        try {
          // Create prompt for post generation
          const prompt = this.buildPostGenerationPrompt(
            character,
            recentPosts,
            selectedTopic,
            selectedAdjective,
            useAllTopicsAndAdjectives,
            userContent?.content,
            minLength,
            maxLength
          )

          // Generate post using LLM
          const response = await callLLM<z.infer<typeof postSchema>>(prompt, {
            provider: "anthropic",
            modelSize: "large",
            maxTokens: 6000,
            temperature: 0.8,
            zodSchema: postSchema,
          })

          if (!response || !response.post || !response.thought) {
            logger.warn("Invalid response format from LLM", response)
            throw new Error("Invalid response format from LLM")
          }

          generatedPost = response.post.trim()
          thought = response.thought.trim()

          // Validate post length
          if (
            generatedPost.length >= minLength &&
            generatedPost.length <= maxLength
          ) {
            success = true
            break // Success!
          } else {
            retryCount++
            logger.warn(
              `Post length validation failed (${generatedPost.length} chars). Retry ${retryCount}/${maxRetries}`
            )
            if (retryCount >= maxRetries) {
              throw new Error(
                `Failed to generate post within length constraints after ${maxRetries} attempts. Last attempt: ${generatedPost.length} characters (min: ${minLength}, max: ${maxLength})`
              )
            }
          }
        } catch (error) {
          retryCount++
          logger.warn(`Post generation attempt ${retryCount} failed:`, error)
          // wait a few seconds before retrying
          await new Promise((resolve) =>
            setTimeout(resolve, Math.floor(Math.random() * 3000) + 2000)
          )
          if (retryCount >= maxRetries) {
            throw new Error(
              `Failed to generate post after ${maxRetries} attempts: ${error}`
            )
          }
        }
      }

      // Check if we successfully generated a valid post
      if (!success) {
        throw new Error("Failed to generate a valid post within retry limits")
      }

      // Store the generated post in memory for future reference
      if (this.memoryAdapter) {
        try {
          await this.memoryAdapter.createMemory({
            agentId: this.agentData.id,
            type: "interaction",
            content: {
              text: generatedPost,
            },
            context: {
              platform: "linkedin",
              id: contextId,
              type: "user_interaction",
              metadata: {
                postType: "original",
                characterName: character.name,
              },
            },
            metadata: {
              platform: "linkedin",
              postType: "original",
              characterName: character.name,
              generatedAt: new Date().toISOString(),
              selectedTopic: selectedTopic,
              selectedAdjective: selectedAdjective,
              userProvidedContent: userContent?.content || null,
              thought: thought,
              retryCount: retryCount,
              finalLength: generatedPost.length,
            },
          })
        } catch (error) {
          logger.warn("Failed to store post in memory:", error)
        }
      }

      logger.info("Generated LinkedIn post successfully", {
        length: generatedPost.length,
        topic: selectedTopic,
        adjective: selectedAdjective,
        thought: thought,
        retries: retryCount,
      })

      return generatedPost
    } catch (error) {
      logger.error("Failed to generate LinkedIn post:", error)
      throw error // No fallback - return error as requested
    }
  }

  private buildPostGenerationPrompt(
    character: Character,
    recentPosts: Memory[],
    selectedTopic: string | null,
    selectedAdjective: string | null,
    useAllTopicsAndAdjectives: boolean,
    userContent?: string,
    minLength?: number,
    maxLength?: number
  ): string {
    const recentPostsText =
      recentPosts.length > 0
        ? recentPosts.map((p) => `- ${p.content.text}`).join("\n")
        : "No recent posts available"

    const bioText = Array.isArray(character.bio)
      ? character.bio.join(" ")
      : character.bio
    const loreText = character.lore?.join(" ") || ""

    // Handle topics and adjectives based on mode
    let topicsText: string
    let adjectivesText: string
    let focusInstruction: string

    if (useAllTopicsAndAdjectives) {
      topicsText = character.topics?.join(", ") || ""
      adjectivesText = character.adjectives?.join(", ") || ""
      focusInstruction = userContent
        ? `Create a post about: "${userContent}". Use your expertise and perspective to provide valuable insights on this topic.`
        : "Create a post on any topic that interests you."
    } else {
      topicsText = selectedTopic || ""
      adjectivesText = selectedAdjective || ""
      focusInstruction = `Create a post about "${selectedTopic}" with a ${selectedAdjective} tone/perspective.`
    }

    const postExamples = character.postExamples?.slice(0, 3).join("\n- ") || ""

    // Get style guidelines
    const styleAll = character.style?.all?.join(", ") || ""
    const stylePost = character.style?.post?.join(", ") || ""

    return `You are ${character.name}, creating a LinkedIn post that reflects your unique voice and perspective.

<character>
<bio>${bioText}</bio>
<lore>${loreText}</lore>
<topics>${topicsText}</topics>
<adjectives>${adjectivesText}</adjectives>
<style_guidelines>${styleAll} ${stylePost}</style_guidelines>
</character>

<post_examples>
${postExamples}
</post_examples>

<recent_posts>
${recentPostsText}
</recent_posts>

<task>
${focusInstruction}
</task>

<requirements>
- Write a LinkedIn post in ${character.name}'s voice and style
- The post should be professional but authentic to the character
- Avoid repeating topics or phrases from recent posts
- Use insights from your bio, lore, and areas of expertise
- Keep it engaging and valuable for a LinkedIn audience
- Length: ${minLength}-${maxLength} characters
- Include relevant hashtags if appropriate for the character
- Do NOT copy or closely paraphrase the recent posts listed above
- First think about what you want to communicate, then write the post
</requirements>

Respond with both your post and your thought process. Think about what message you want to convey and why it matters to your audience.`
  }

  async sendPost(content: PostContent): Promise<PlatformPost> {
    this.ensureAuthenticated()
    const decryptedToken = decryptToken(this.credentials.accessToken)
    if (!decryptedToken) {
      throw new Error("Failed to decrypt LinkedIn access token")
    }
    return sendLinkedInTextPost(content.text, this.personSub, decryptedToken)
  }

  /**
   * Move a LinkedIn post to draft state (effectively "deleting" it)
   */
  async draftPost(postId: string): Promise<boolean> {
    this.ensureAuthenticated()

    try {
      logger.info("Moving LinkedIn post to draft state:", postId)

      const decryptedToken = decryptToken(this.credentials.accessToken)

      if (!decryptedToken) {
        throw new Error("Failed to decrypt LinkedIn access token")
      }

      return draftLinkedInPost(postId, decryptedToken)
    } catch (error) {
      logger.error("Failed to move LinkedIn post to draft state:", error)
      return false
    }
  }

  /**
   * Set up automated posting interval based on agent settings
   */
  setupPostingInterval(): void {
    if (!this.agentSettings) {
      logger.warn("No agent settings found, skipping posting interval setup")
      return
    }

    const maxPostsPerWeek = this.agentSettings.maxPostsPerWeek
    if (maxPostsPerWeek <= 0) {
      logger.info("Posting disabled (maxPostsPerWeek = 0)")
      return
    }

    // Calculate interval in milliseconds
    // 1 week = 7 * 24 * 60 * 60 * 1000 milliseconds
    const weekInMs = 7 * 24 * 60 * 60 * 1000
    const intervalMs = weekInMs / maxPostsPerWeek

    logger.info(
      `Setting up LinkedIn posting interval: ${maxPostsPerWeek} posts/week (every ${Math.round(intervalMs / 1000 / 60)} minutes)`
    )
    if (createInitialPost) {
      logger.info("For development though, we will post in 15 seconds")
      setTimeout(() => {
        this.createPost()
      }, 10000)
    }

    this.postingInterval = setInterval(async () => {
      if (this.isPosting) {
        logger.debug("Skipping LinkedIn post - already posting")
        return
      }

      this.isPosting = true
      try {
        // await this.createPost()
        logger.info("Scheduled LinkedIn post created successfully")
      } catch (error) {
        logger.error("Failed to create scheduled LinkedIn post:", error)
      } finally {
        this.isPosting = false
      }
    }, intervalMs)
  }

  /**
   * Start the posting client
   */
  start(): void {
    logger.info("Starting LinkedIn post client...")
    this.setupPostingInterval()
    logger.info("LinkedIn post client started successfully")
  }

  /**
   * Stop the posting client
   */
  stop(): void {
    logger.info("Stopping LinkedIn post client...")

    // Clear posting interval
    if (this.postingInterval) {
      clearInterval(this.postingInterval)
      this.postingInterval = null
    }

    this.isAuthenticated = false
    this.isPosting = false

    logger.info("LinkedIn post client stopped")
  }

  /**
   * Check if the client is currently posting
   */
  isCurrentlyPosting(): boolean {
    return this.isPosting
  }

  /**
   * Get the current posting interval
   */
  getPostingInterval(): NodeJS.Timeout | null {
    return this.postingInterval
  }

  private ensureAuthenticated(): void {
    if (!this.isAuthenticated) {
      throw new Error("LinkedIn post client is not authenticated")
    }
  }
}
