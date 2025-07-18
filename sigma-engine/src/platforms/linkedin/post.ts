import { PlatformPost } from "../PlatformClient"
import logger from "@squib/logger"
import { decryptToken } from "@squib/encryption"
import { FullLinkedinAgent } from "../../types/agent"
import {
  actionsTable,
  charactersTable,
  db,
  InferSelectModel,
  LinkedinAgentSettings,
  LinkedInCredentials,
} from "@squib/db"
import { draftLinkedInPost, sendLinkedInTextPost } from "./utils"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { ContextManager } from "../../memory/context"
import { Memory } from "../../memory/types"
import callLLM from "@squib/llm"
import z from "zod"
import { ANTHROPIC_KEY, agentManager } from "../../index"
import { CONFIG } from "sigma-engine/src/config"
import { SigmaRuntime } from "../../core/SigmaRuntime"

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
  private runtime: SigmaRuntime

  constructor(agentData: FullLinkedinAgent, runtime: SigmaRuntime) {
    this.agentData = agentData
    this.agentSettings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.runtime = runtime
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
      logger.warn("Skipping LinkedIn post - already posting")
      return null
    }
    this.isPosting = true

    try {
      logger.info("Creating LinkedIn post")

      const { post: content, variations, thought } = await this.handleCreatePost()

      // Store post decision as memory for learning purposes
      const memoryId = await this.storePostDecisionMemory(content)

      if (this.agentSettings.postBehavior === "auto") {
        if (!this.credentials.accessToken || this.credentials.accessToken.trim() === '') {
          throw new Error("LinkedIn access token is not configured")
        }
        
        const decryptedToken = decryptToken(this.credentials.accessToken)

        if (!decryptedToken || decryptedToken.trim() === '') {
          throw new Error("Failed to decrypt LinkedIn access token or token is empty")
        }

        const posted = await sendLinkedInTextPost(content, this.personSub, decryptedToken)
        const autoActionResult = await db
          .insert(actionsTable)
          .values({
            agentId: this.agentData.id,
            client: "linkedin",
            type: "post",
            status: "approved",
            data: {
              client: "linkedin",
              type: "post",
              content: content,
              url: posted.url,
              variations: variations,
              originalVersion: {
                post: content,
                thought: thought,
                style: "original",
                objectives: ["Primary version following character voice and guidelines"],
              },
            },
          })
          .returning({ id: actionsTable.id })

        // Update memory to mark as executed
        if (memoryId) {
          await this.updatePostMemoryAsExecuted(memoryId, autoActionResult[0].id, true, posted)
        }

        return posted
      } else if (this.agentSettings.postBehavior === "approval") {
        const pendingActionResult = await db
          .insert(actionsTable)
          .values({
            agentId: this.agentData.id,
            client: "linkedin",
            type: "post",
            status: "pending",
            data: {
              client: "linkedin",
              type: "post",
              content: content,
              variations: variations,
              originalVersion: {
                post: content,
                thought: thought,
                style: "original",
                objectives: ["Primary version following character voice and guidelines"],
              },
            },
          })
          .returning({ id: actionsTable.id })

        // Store memory ID mapping for later use in approval/rejection
        if (memoryId) {
          await this.runtime.setCache(
            `action_memory_${pendingActionResult[0].id}`,
            memoryId,
            new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
          )
        }

        logger.debug(
          `LinkedIn post queued for approval with action ID ${pendingActionResult[0].id}`,
        )
        return null
      } else {
        logger.error("Posting is disabled or behavior value is invalid, stopping client")
        this.stop()
        return null
      }
    } catch (error) {
      logger.error("Failed to create LinkedIn post:", error)
      throw error
    } finally {
      this.isPosting = false
    }
  }

  /**
   * Generate post content using AI
   */
  async handleCreatePost(userContent?: UserContentInput): Promise<{ post: string; variations: any[]; thought: string }> {
    try {
      const character = this.agentData.character
      if (!character) {
        throw new Error("No character data available for agent")
      }

      // Handle non-string content types (not implemented yet)
      if (userContent && userContent.type !== "string") {
        logger.warn(`Content type "${userContent.type}" is not supported yet`)
        return { post: "", variations: [], thought: "" }
      }

      // NEW: Get temporal learning service for enhanced memory retrieval
      const temporalService = agentManager.getTemporalLearningService()

      // NEW: Get context-aware memories with clustering insights
      const context = {
        platform: "linkedin",
        actionType: "post",
        topic: character.topics?.[Math.floor(Math.random() * character.topics.length)],
        adjective: character.adjectives?.[Math.floor(Math.random() * character.adjectives.length)],
        query: userContent?.content || "recent successful posts",
      }

      const contextMemories = await temporalService.getContextAwareMemories(
        this.agentData.id,
        context,
        {
          limit: 15,
          includeRules: true,
          includeStructuredContext: true,
        },
      )

      // Select topic and adjective (either random or use all for user content)
      let selectedTopic: string | null = null
      let selectedAdjective: string | null = null
      let useAllTopicsAndAdjectives = false

      if (userContent?.type === "string") {
        // User provided content - use all topics and adjectives
        useAllTopicsAndAdjectives = true
      } else {
        // Use context-selected or random selection
        selectedTopic = context.topic || null
        selectedAdjective = context.adjective || null
      }

      // LinkedIn posts can be longer than Twitter
      const maxLength = 3000
      const minLength = 150

      const postSchema = z.object({
        post: z.string(),
        thought: z.string(),
        rulesApplied: z.array(z.string()).optional(),
        avoidedPatterns: z.array(z.string()).optional(),
      })

      const variationsSchema = z.object({
        original: z.object({
          post: z.string(),
          thought: z.string(),
          rulesApplied: z.array(z.string()).optional(),
          avoidedPatterns: z.array(z.string()).optional(),
          style: z.string().optional(),
          objectives: z.array(z.string()).optional(),
        }),
        variations: z.array(z.object({
          post: z.string(),
          thought: z.string(),
          style: z.string().optional(),
          objectives: z.array(z.string()).optional(),
          lengthType: z.enum(["shorter", "standard", "longer"]).optional(),
        })),
      })

      let generatedPost: string = ""
      let thought: string = ""
      let rulesApplied: string[] = []
      let avoidedPatterns: string[] = []
      let variations: any[] = []
      let retryCount = 0
      const maxRetries = 5
      let success = false

      // First generate the original post
      while (retryCount < maxRetries && !success) {
        try {
          // Create enhanced prompt with clustering insights
          const prompt = this.buildEnhancedPostGenerationPrompt(
            character,
            contextMemories,
            selectedTopic,
            selectedAdjective,
            useAllTopicsAndAdjectives,
            userContent?.content,
            minLength,
            maxLength,
          )

          // Generate post using LLM
          const response = await callLLM<z.infer<typeof postSchema>>(prompt, {
            apiKey: ANTHROPIC_KEY,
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
          rulesApplied = response.rulesApplied || []
          avoidedPatterns = response.avoidedPatterns || []

          // Validate post length
          if (generatedPost.length >= minLength && generatedPost.length <= maxLength) {
            success = true
            break // Success!
          } else {
            retryCount++
            logger.warn(
              `Post length validation failed (${generatedPost.length} chars). Retry ${retryCount}/${maxRetries}`,
            )
            if (retryCount >= maxRetries) {
              throw new Error(
                `Failed to generate post within length constraints after ${maxRetries} attempts. Last attempt: ${generatedPost.length} characters (min: ${minLength}, max: ${maxLength})`,
              )
            }
          }
        } catch (error) {
          retryCount++
          logger.warn(`Post generation attempt ${retryCount} failed:`, error)
          // wait a few seconds before retrying
          await new Promise((resolve) =>
            setTimeout(resolve, Math.floor(Math.random() * 3000) + 2000),
          )
          if (retryCount >= maxRetries) {
            throw new Error(`Failed to generate post after ${maxRetries} attempts: ${error}`)
          }
        }
      }

      // Check if we successfully generated a valid post
      if (!success) {
        throw new Error("Failed to generate a valid post within retry limits")
      }

      // Now generate variations
      try {
        const variationsPrompt = this.buildVariationsPrompt(
          character,
          generatedPost,
          thought,
          selectedTopic,
          selectedAdjective,
          minLength,
          maxLength,
        )

        const variationsResponse = await callLLM<z.infer<typeof variationsSchema>>(variationsPrompt, {
          apiKey: ANTHROPIC_KEY,
          provider: "anthropic",
          modelSize: "large",
          maxTokens: 8000,
          maxTimeout: 30000,
          temperature: 0.9,
          zodSchema: variationsSchema,
        })

        if (variationsResponse && variationsResponse.variations) {
          variations = variationsResponse.variations
          logger.debug(`Generated ${variations.length} variations for LinkedIn post`)
        }
      } catch (error) {
        logger.warn("Failed to generate variations, continuing with original post only:", error)
      }

      // Store the generated post in memory for future reference
      if (this.memoryAdapter) {
        try {
          await this.memoryAdapter.createMemory({
            agentId: this.agentData.id,
            type: "interaction",
            content: {
              text: generatedPost,
              metadata: {
                postType: "original",
                postLength: generatedPost.length,
                characterName: character.name,
              },
            },
            context: {
              platform: "linkedin",
              id: `linkedin_user_interaction_posts_${this.agentData.id}`,
              type: "user_interaction",
              metadata: {
                // Hierarchical context information (following memories.md structure)
                contextHierarchy: [
                  "linkedin", // Platform level
                  "user_interaction_linkedin", // Context type with platform
                  `linkedin_user_interaction_posts_${this.agentData.id}`, // Specific context ID
                ],
                // Context relationships
                relatedContexts: {
                  platformContext: "linkedin",
                  actionContext: "post_creation",
                  userInteractionContext: `user_${this.agentData.userId || 'unknown'}_linkedin`,
                },
                postType: "original",
                characterName: character.name,
              },
            },
            metadata: {
              // Standard metadata fields following memories.md
              platform: "linkedin",
              memorySystemVersion: "1.0.0",
              schemaCompliance: "memories.md-v1",
              createdBy: "LinkedInPostClient",
              
              // Temporal metadata
              creationTimestamp: Date.now(),
              creationDate: new Date().toISOString(),
              timeOfDay: new Date().getHours(),
              dayOfWeek: new Date().getDay(),
              
              // Content metadata
              postType: "original",
              characterName: character.name,
              generatedAt: new Date().toISOString(),
              selectedTopic: selectedTopic,
              selectedAdjective: selectedAdjective,
              userProvidedContent: userContent?.content || null,
              thought: thought,
              retryCount: retryCount,
              finalLength: generatedPost.length,
              
              // Clustering insights
              rulesApplied: rulesApplied,
              avoidedPatterns: avoidedPatterns,
              appliedRulesCount: contextMemories.applicableRules.length,
              memoryContextSize: contextMemories.memories.length,
              weightingInsights: contextMemories.weightingInsights,
              
              // Context features for clustering (following memories.md specification)
              contextFeatures: {
                platform: "linkedin",
                actionType: "post",
                contentType: "original_post",
                topic: selectedTopic,
                adjective: selectedAdjective,
                contentLength: generatedPost.length,
                wordCount: generatedPost.split(" ").length,
                hasHashtags: generatedPost.includes("#"),
                hasMentions: generatedPost.includes("@"),
                hasLinks: generatedPost.includes("http"),
                hasEmojis: /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u.test(generatedPost),
                hasQuestions: generatedPost.includes("?"),
                hasExclamations: generatedPost.includes("!"),
                timeOfDay: new Date().getHours(),
                dayOfWeek: new Date().getDay(),
                isOriginalContent: true,
                sentenceCount: generatedPost.split(/[.!?]+/).filter(s => s.trim().length > 0).length,
                readabilityScore: generatedPost.split(" ").length / Math.max(1, generatedPost.split(/[.!?]+/).filter(s => s.trim().length > 0).length),
              },
              
              // Store variations
              variations: variations.map(v => ({
                post: v.post,
                thought: v.thought,
                style: v.style,
                objectives: v.objectives,
                lengthType: v.lengthType,
              })),
              originalVersion: {
                post: generatedPost,
                thought: thought,
                style: "original",
                objectives: ["Primary version following character voice and guidelines"],
              },
            },
          })
        } catch (error) {
          logger.warn("Failed to store post in memory:", error)
        }
      }

      logger.info(`${this.agentData.id} generated LinkedIn post successfully: ${generatedPost}`)
      logger.debug("Generated LinkedIn post successfully", {
        length: generatedPost.length,
        topic: selectedTopic,
        adjective: selectedAdjective,
        thought: thought,
        retries: retryCount,
        rulesApplied: rulesApplied.length,
        avoidedPatterns: avoidedPatterns.length,
      })

      return { post: generatedPost, variations, thought }
    } catch (error) {
      logger.error("Failed to generate LinkedIn post:", error)
      throw error
    }
  }

  /**
   * Build prompt for generating variations of the original post
   */
  private buildVariationsPrompt(
    character: InferSelectModel<typeof charactersTable>,
    originalPost: string,
    originalThought: string,
    selectedTopic: string | null,
    selectedAdjective: string | null,
    minLength: number,
    maxLength: number,
  ): string {
    const characterName = character.name

    return `You are ${characterName}. You've just created this LinkedIn post:

<original_post>
${originalPost}
</original_post>

<original_thought>
${originalThought}
</original_thought>

Now create 4 variations of this post that maintain the same core message but offer different approaches:

1. A shorter, more concise version (${Math.floor(minLength * 0.8)}-${Math.floor(maxLength * 0.5)} chars)
2. A standard variation with slightly different wording and perspective
3. A longer, more detailed version (up to ${maxLength} chars)
4. An alternative angle or framing of the same topic

<requirements>
- Each variation must stay true to ${characterName}'s voice and character
- Maintain the core message and intent of the original post
- LinkedIn posts can be longer and more professional than Twitter
- Ensure each variation feels natural and not forced
- Include proper formatting (line breaks, paragraphs) for readability
- Provide distinct value - not just minor word changes
- Include metadata about the style and objectives of each variation
</requirements>

Create variations that give the user meaningful options to choose from.`
  }

  /**
   * Build enhanced prompt with clustering insights and context weighting
   */
  private buildEnhancedPostGenerationPrompt(
    character: InferSelectModel<typeof charactersTable>,
    contextMemories: {
      memories: Memory[]
      applicableRules: any[]
      structuredContext?: any
      weightingInsights: any
    },
    selectedTopic: string | null,
    selectedAdjective: string | null,
    useAllTopicsAndAdjectives: boolean,
    userContent?: string,
    minLength?: number,
    maxLength?: number,
  ): string {
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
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

    // Build context sections from structured context
    const structuredContext = contextMemories.structuredContext
    const contextSections = []

    if (structuredContext?.recentSuccesses?.length > 0) {
      contextSections.push(`<recent_successes>
${structuredContext.recentSuccesses.join("\n")}
</recent_successes>`)
    }

    if (structuredContext?.avoidancePatterns?.length > 0) {
      contextSections.push(`<avoidance_patterns>
${structuredContext.avoidancePatterns.join("\n")}
</avoidance_patterns>`)
    }

    if (structuredContext?.userPreferences?.length > 0) {
      contextSections.push(`<user_preferences>
${structuredContext.userPreferences.join("\n")}
</user_preferences>`)
    }

    if (structuredContext?.topicInsights?.length > 0) {
      contextSections.push(`<topic_insights>
${structuredContext.topicInsights.join("\n")}
</topic_insights>`)
    }

    // Build applicable rules section
    const applicableRulesText =
      contextMemories.applicableRules.length > 0
        ? contextMemories.applicableRules
            .slice(0, 5)
            .map((rule) => `- ${rule.condition}: ${rule.action} (priority: ${rule.priority})`)
            .join("\n")
        : "No specific rules apply to this context"

    return `You are ${character.name}, a professional thought leader creating a LinkedIn post that demonstrates expertise and provides genuine value to your network.

<professional_profile>
<name>${character.name}</name>
<bio>${bioText}</bio>
<professional_background>${loreText}</professional_background>
<expertise_areas>${topicsText}</expertise_areas>
<professional_traits>${adjectivesText}</professional_traits>
<communication_style>${styleAll} ${stylePost}</communication_style>
<knowledge_domains>${character.knowledge?.slice(0, 8)?.join(", ") || "Professional expertise"}</knowledge_domains>
</professional_profile>

<post_examples>
${postExamples}
</post_examples>

${contextSections.join("\n\n")}

<applicable_rules>
${applicableRulesText}
</applicable_rules>

<content_focus>
${focusInstruction}
</content_focus>

<linkedin_professional_requirements>
**Platform Context**: LinkedIn (Professional networking and thought leadership)
**Audience**: Industry professionals, colleagues, potential clients, business partners
**Content Purpose**: Build professional authority, share valuable insights, engage network
**Professional Tone**: Authoritative yet approachable, value-driven, authentic
**Length**: ${minLength}-${maxLength} characters (LinkedIn's engagement sweet spot)
**Value Proposition**: Each post must provide actionable insights or thought-provoking perspectives
</linkedin_professional_requirements>

<professional_post_structure>
Follow this professional LinkedIn post structure:

**Hook** (1-2 sentences): Compelling opening that grabs professional attention
- Use a surprising statistic, provocative question, or contrarian viewpoint
- Create immediate relevance to your professional audience

**Context** (1-2 sentences): Brief background or setup for your insight
- Establish the professional scenario or challenge
- Provide necessary context for your expertise

**Value** (2-3 sentences): Main insight, lesson, or actionable takeaway
- Share your unique professional perspective or framework
- Provide specific, implementable advice or insights

**Evidence** (1-2 sentences): Supporting examples, data, or personal experience
- Include concrete examples from your professional experience
- Use specific metrics, case studies, or industry data when relevant

**Application** (1-2 sentences): How readers can apply this professionally
- Give clear next steps or practical implementation advice
- Make it immediately actionable for your audience

**Engagement** (1 sentence): Question or call-to-action for network discussion
- Ask a thoughtful question that encourages professional dialogue
- Invite specific expertise or experiences from your network
</professional_post_structure>

<professional_formatting>
**LinkedIn Formatting Best Practices:**
- Use line breaks and white space for readability
- Include bullet points (→ •) or numbered lists for key insights
- Use professional emojis sparingly (📊 💡 🎯 ✅ 🔑)
- Add 2-5 relevant hashtags at the end
- Bold key phrases with **text** when appropriate
- Use questions to drive engagement

**Professional Language:**
- Industry-appropriate terminology and jargon
- Confident, authoritative tone without being arrogant
- Specific examples and concrete details
- Actionable advice and implementable insights
- Authentic professional voice that builds trust
</professional_formatting>

<content_quality_standards>
Your post must demonstrate:
1. **Professional Expertise**: Deep knowledge in your field
2. **Thought Leadership**: Unique insights or fresh perspectives
3. **Value Creation**: Actionable advice that helps your audience
4. **Authentic Voice**: Genuine professional personality
5. **Network Engagement**: Content that sparks meaningful professional discussion
6. **Industry Relevance**: Timely and relevant to current professional challenges
7. **Professional Credibility**: Content that builds your professional reputation
</content_quality_standards>

<professional_content_types>
Choose from these professional content approaches:

**Industry Insight**: Share analysis of trends, market shifts, or industry developments
**Professional Lesson**: Discuss lessons learned from real professional experiences
**Framework/Methodology**: Present structured approaches to common professional challenges
**Behind-the-Scenes**: Share professional journey insights and career development
**Thought Leadership**: Challenge conventional wisdom with evidence-based arguments
**Network Question**: Ask strategic questions that generate valuable professional discussion
**Case Study**: Analyze specific professional scenarios and outcomes
**Best Practice**: Share proven methodologies and professional standards
</professional_content_types>

Create a LinkedIn post that establishes ${character.name} as a credible professional authority while maintaining their authentic voice and providing genuine value to their professional network.

Follow the applicable rules, avoid mentioned patterns, and track which professional guidelines you applied in your response.`
  }

  /**
   * Send a post directly (for approved actions)
   */
  async sendPost(content: string, memoryId?: string, actionId?: string): Promise<PlatformPost> {
    this.ensureAuthenticated()
    // Validate token before decryption
    if (!this.credentials.accessToken || this.credentials.accessToken.trim() === '') {
      throw new Error("LinkedIn access token is not configured")
    }
    
    const decryptedToken = decryptToken(this.credentials.accessToken)
    if (!decryptedToken || decryptedToken.trim() === '') {
      throw new Error("Failed to decrypt LinkedIn access token or token is empty")
    }

    const postData = await sendLinkedInTextPost(content, this.personSub, decryptedToken)

    // Update memory if provided (for approved actions)
    if (memoryId && actionId) {
      await this.updatePostMemoryAsExecuted(memoryId, actionId, true, postData)
    }

    return postData
  }

  /**
   * Move a LinkedIn post to draft state (effectively "deleting" it)
   */
  async draftPost(postId: string): Promise<boolean> {
    this.ensureAuthenticated()

    try {
      logger.info("Moving LinkedIn post to draft state:", postId)

      // Validate token before decryption
      if (!this.credentials.accessToken || this.credentials.accessToken.trim() === '') {
        throw new Error("LinkedIn access token is not configured")
      }
      
      const decryptedToken = decryptToken(this.credentials.accessToken)

      if (!decryptedToken || decryptedToken.trim() === '') {
        throw new Error("Failed to decrypt LinkedIn access token or token is empty")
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
      `Setting up LinkedIn posting interval: ${maxPostsPerWeek} posts/week (every ${Math.round(intervalMs / 1000 / 60)} minutes)`,
    )
    if (CONFIG.linkedin.createInitialPost) {
      logger.info("Initial post enabled, will post in 5 seconds")
      setTimeout(() => {
        this.createPost()
      }, 5000)
    }

    this.postingInterval = setInterval(async () => {
      try {
        await this.createPost()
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

  /**
   * Store post decision as memory for learning purposes
   */
  private async storePostDecisionMemory(content: string): Promise<string | null> {
    if (!this.memoryAdapter) return null

    try {
      const character = this.agentData.character
      const memoryId = await this.memoryAdapter.createMemory({
        agentId: this.agentData.id,
        type: "interaction",
        content: {
          text: `Decided to create LinkedIn post: "${content}"`,
          metadata: {
            actionType: "post",
            postLength: content.length,
            postBehavior: this.agentSettings.postBehavior,
          },
        },
        context: {
          platform: "linkedin",
          id: `linkedin_user_interaction_post_decision_${Date.now()}`,
          type: "user_interaction",
          metadata: {
            // Hierarchical context information (following memories.md structure)
            contextHierarchy: [
              "linkedin", // Platform level
              "user_interaction_linkedin", // Context type with platform
              `linkedin_user_interaction_post_decision_${Date.now()}`, // Specific context ID
            ],
            // Context relationships
            relatedContexts: {
              platformContext: "linkedin",
              actionContext: "post_creation",
              userInteractionContext: `user_${this.agentData.userId || 'unknown'}_linkedin`,
            },
            actionType: "post",
            postLength: content.length,
            postBehavior: this.agentSettings.postBehavior,
          },
        },
        platformId: "linkedin", // Set to agent's platform
        userId: this.agentData.userId || undefined,
        importance: 1.0, // Posts are generally important actions
        metadata: {
          // Standard metadata fields following memories.md
          platform: "linkedin",
          memorySystemVersion: "1.0.0",
          schemaCompliance: "memories.md-v1",
          createdBy: "LinkedInPostClient",
          
          // Temporal metadata
          creationTimestamp: Date.now(),
          creationDate: new Date().toISOString(),
          timeOfDay: new Date().getHours(),
          dayOfWeek: new Date().getDay(),
          
          // Content metadata
          actionType: "post",
          postContent: content,
          characterName: character?.name,
          postBehavior: this.agentSettings.postBehavior,
          decisionMade: true,
          executed: false, // Will be updated when post is executed
          postLength: content.length,
          queuedAt: new Date().toISOString(),
          status: "queued",
          
          // Context features for clustering (following memories.md specification)
          contextFeatures: {
            platform: "linkedin",
            actionType: "post",
            contentType: "post_decision",
            contentLength: content.length,
            wordCount: content.split(" ").length,
            hasHashtags: content.includes("#"),
            hasMentions: content.includes("@"),
            hasLinks: content.includes("http"),
            hasEmojis: /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u.test(content),
            hasQuestions: content.includes("?"),
            hasExclamations: content.includes("!"),
            timeOfDay: new Date().getHours(),
            dayOfWeek: new Date().getDay(),
            isDecisionMemory: true,
            sentenceCount: content.split(/[.!?]+/).filter(s => s.trim().length > 0).length,
            readabilityScore: content.split(" ").length / Math.max(1, content.split(/[.!?]+/).filter(s => s.trim().length > 0).length),
          },
        },
      })

      logger.debug(
        `Stored LinkedIn post decision memory ${memoryId} for post content: ${content.slice(0, 50)}...`,
      )
      return memoryId
    } catch (error) {
      logger.error(`Failed to store LinkedIn post decision memory:`, error)
      return null
    }
  }

  /**
   * Update post memory when post is executed
   */
  private async updatePostMemoryAsExecuted(
    memoryId: string,
    actionId: string,
    executed: boolean,
    postData?: PlatformPost,
  ): Promise<void> {
    if (!this.memoryAdapter) return

    try {
      await this.memoryAdapter.updateMemory(memoryId, this.agentData.id, {
        metadata: {
          executed: executed,
          executedAt: executed ? new Date().toISOString() : undefined,
          actionId: actionId,
          status: executed ? "executed" : "pending",
          postId: postData?.id,
          postUrl: postData?.url,
          postedAt: postData?.createdAt?.toISOString(),
        },
      })

      logger.debug(
        `Updated LinkedIn post memory ${memoryId} - executed: ${executed}, actionId: ${actionId}`,
      )
      if (postData) {
        logger.debug(`LinkedIn post published: ${postData.url}`)
      }
    } catch (error) {
      logger.error(`Failed to update LinkedIn post memory ${memoryId}:`, error)
    }
  }

  private ensureAuthenticated(): void {
    if (!this.isAuthenticated) {
      throw new Error("LinkedIn post client is not authenticated")
    }
  }
}