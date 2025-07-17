import logger from "@squib/logger"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { agentsTable, charactersTable, db, eq, InferSelectModel, memoriesTable } from "@squib/db"
import callLLM from "@squib/llm"
import { z } from "zod"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { ContextManager } from "../../memory/context"
import { ANTHROPIC_KEY } from "../../index"

// =================================================================
// Abstract Base Classes and Interfaces
// =================================================================

// Abstract platform data interface
interface PlatformContent {
  username: string
  displayName: string
  bio: string | null
  selectedContent: string[]
  platform: "twitter" | "linkedin"
}

// Abstract training iteration interface
interface TrainingIteration {
  iteration: number
  generatedContent: string[]
  realContent: string[]
  accuracy: number
  improvements: z.infer<typeof CharacterImprovementSchema>
  timestamp: Date
}

// =================================================================
// Platform-Agnostic Schemas
// =================================================================

// Schema for refined platform content input
const PlatformContentSchema = z.object({
  username: z.string(),
  displayName: z.string(),
  bio: z.string().nullable(),
  selectedContent: z.array(z.string()),
  platform: z.enum(["twitter", "linkedin"]),
})

export type PlatformContentType = z.infer<typeof PlatformContentSchema>

// Schema for training loop input
const TrainingLoopInputSchema = z.object({
  characterId: z.string().uuid(),
  userId: z.string().uuid(),
  platformContent: PlatformContentSchema,
  agentId: z.string().uuid(),
})

export type TrainingLoopInput = z.infer<typeof TrainingLoopInputSchema>

// Schema for LLM content generation responses
const ContentGenerationSchema = z.object({
  content: z.array(z.string()).length(10),
  reasoning: z.string(),
})

const ContentClassificationSchema = z.object({
  classifications: z
    .array(
      z.object({
        contentIndex: z.number(),
        isReal: z.boolean(),
        confidence: z
          
          .number()
          
          .min(0)
          
          .max(100)
          
          .transform((val) => ((val > 1 ? val / 100 : val))),
        reasoning: z.string(),
      }),
    )
    .length(20),
  overallAccuracy: z
    
    .number()
    
    .min(0)
    
    .max(100)
    
    .transform((val) => ((val > 1 ? val / 100 : val))),
  patterns: z.object({
    realContentPatterns: z.array(z.string()),
    generatedContentPatterns: z.array(z.string()),
    suggestions: z.array(z.string()),
  }),
})

const CharacterImprovementSchema = z.object({
  improvements: z.object({
    bio: z.array(z.string()).optional(),
    lore: z.array(z.string()).optional(),
    topics: z.array(z.string()).optional(),
    adjectives: z.array(z.string()).optional(),
    style: z
      .object({
        all: z.array(z.string()).optional(),
        chat: z.array(z.string()).optional(),
        post: z.array(z.string()).optional(),
      })
      .optional(),
    postExamples: z.array(z.string()).optional(),
  }),
  reasoning: z.string(),
})

// =================================================================
// Abstract Platform Training Client
// =================================================================

abstract class PlatformTrainingClient {
  protected runtime: SigmaRuntime | null = null
  protected memoryAdapter: MemoryAdapter
  protected contextManager: ContextManager
  protected iterations: TrainingIteration[] = []

  protected abstract contentType: string // 'tweet' or 'post'
  protected abstract platformName: string // 'Twitter' or 'LinkedIn'

  constructor(runtime?: SigmaRuntime) {
    this.runtime = runtime || null
    this.memoryAdapter = new MemoryAdapter()
    this.contextManager = new ContextManager()
  }

  /**
   * Main training loop entry point
   */
  async runTrainingLoop(input: TrainingLoopInput): Promise<{
    success: boolean
    finalCharacter?: InferSelectModel<typeof charactersTable>
    iterations: TrainingIteration[]
    memoriesCreated: number
    error?: string
  }> {
    try {
      // Validate input
      const validatedInput = TrainingLoopInputSchema.parse(input)

      // Check if we have enough content for training
      if (
        !validatedInput.platformContent.selectedContent ||
        validatedInput.platformContent.selectedContent.length < 5
      ) {
        logger.warn(
          `Insufficient ${this.platformName} content for training. Need at least 5 ${this.contentType}s, got ${validatedInput.platformContent.selectedContent?.length || 0}`,
        )
        return {
          success: false,
          iterations: [],
          memoriesCreated: 0,
          error: `Insufficient ${this.platformName} content for training. Need at least 5 ${this.contentType}s, got ${validatedInput.platformContent.selectedContent?.length || 0}. Skipping training loop.`,
        }
      }

      // Fetch the character
      const character = await db.query.charactersTable.findFirst({
        where: eq(charactersTable.id, validatedInput.characterId),
      })

      if (!character) {
        throw new Error(`Character ${validatedInput.characterId} not found`)
      }

      // Initialize character if empty
      if (!character.bio || character.bio.length === 0) {
        character.bio = [
          `AI assistant based on ${validatedInput.platformContent.displayName}${this.platformName === "LinkedIn" ? " (Professional)" : ""}`,
        ]
      }

      let currentCharacter = { ...character }
      let memoriesCreated = 0

      const agentId = validatedInput.agentId
      if (!agentId) {
        throw new Error("Agent ID is required for training")
      }

      logger.info(
        `Starting ${this.platformName} training loop for character ${validatedInput.characterId}`,
      )

      // Run up to 5 iterations or until accuracy is low enough
      const MAX_ITERATIONS = 5
      const TARGET_ACCURACY = 0.6 // We want the LLM to be only 60% accurate

      for (let i = 0; i < MAX_ITERATIONS; i++) {
        logger.info(`Running ${this.platformName} training iteration ${i + 1}/${MAX_ITERATIONS}`)

        // Generate content using current character
        logger.info(`Iteration ${i + 1}: Generating 10 ${this.contentType}s`)
        const generatedContent = await this.generateContent(
          currentCharacter,
          validatedInput.platformContent,
        )

        // Sample 10 real content pieces
        const sampledRealContent = this.sampleContent(
          validatedInput.platformContent.selectedContent,
          10,
        )

        // Mix and classify content
        logger.info(
          `Iteration ${i + 1}: Mixing and classifying 20 ${this.contentType}s (10 real + 10 generated)`,
        )
        const classification = await this.classifyContent(
          generatedContent,
          sampledRealContent,
          currentCharacter,
        )

        logger.info(`Iteration ${i + 1} accuracy: ${classification.overallAccuracy.toFixed(2)}`)

        // Generate improvements if accuracy is too high
        let improvements: z.infer<typeof CharacterImprovementSchema> | null = null
        if (classification.overallAccuracy > TARGET_ACCURACY) {
          logger.info(
            `Iteration ${i + 1}: Accuracy too high (${classification.overallAccuracy.toFixed(2)}), generating improvements`,
          )
          improvements = await this.generateCharacterImprovements(
            currentCharacter,
            classification,
            validatedInput.platformContent,
          )

          // Apply improvements
          currentCharacter = this.applyImprovements(currentCharacter, improvements)
        }

        // Store iteration data
        this.iterations.push({
          iteration: i + 1,
          generatedContent,
          realContent: sampledRealContent,
          accuracy: classification.overallAccuracy,
          improvements: improvements || { improvements: {}, reasoning: "No improvements needed" },
          timestamp: new Date(),
        })

        // Create memories from this iteration
        logger.info(`Iteration ${i + 1}: Creating memories from this iteration`)
        if (agentId) {
          const iterationMemories = await this.createIterationMemories(
            agentId,
            i + 1,
            generatedContent,
            sampledRealContent,
            classification,
            improvements,
          )
          memoriesCreated += iterationMemories
          logger.info(`Iteration ${i + 1}: Created ${iterationMemories} memories`)
        } else {
          logger.info(`Iteration ${i + 1}: Skipping memory creation (no agent ID provided)`)
        }

        // Check if we've reached target accuracy
        if (classification.overallAccuracy <= TARGET_ACCURACY) {
          logger.info(
            `Target accuracy reached at iteration ${i + 1} (${classification.overallAccuracy.toFixed(2)} <= ${TARGET_ACCURACY})`,
          )
          break
        }
      }

      // Save final character to database
      await db
        .update(charactersTable)
        .set({
          bio: currentCharacter.bio,
          lore: currentCharacter.lore,
          topics: currentCharacter.topics,
          adjectives: currentCharacter.adjectives,
          style: currentCharacter.style,
          postExamples: currentCharacter.postExamples,
        })
        .where(eq(charactersTable.id, validatedInput.characterId))

      logger.info(
        `${this.platformName} training loop completed after ${this.iterations.length} iterations. Created ${memoriesCreated} memories.`,
      )

      return {
        success: true,
        finalCharacter: currentCharacter,
        iterations: this.iterations,
        memoriesCreated,
      }
    } catch (error) {
      logger.error(`${this.platformName} training loop failed:`, error)
      return {
        success: false,
        iterations: this.iterations,
        memoriesCreated: 0,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  /**
   * Generate content using the current character - must be implemented by subclasses
   */
  protected abstract generateContent(
    character: InferSelectModel<typeof charactersTable>,
    platformContent: PlatformContentType,
  ): Promise<string[]>

  /**
   * Classify mixed real and generated content - must be implemented by subclasses
   */
  protected abstract classifyContent(
    generatedContent: string[],
    realContent: string[],
    character: InferSelectModel<typeof charactersTable>,
  ): Promise<z.infer<typeof ContentClassificationSchema>>

  /**
   * Generate character improvements - must be implemented by subclasses
   */
  protected abstract generateCharacterImprovements(
    character: InferSelectModel<typeof charactersTable>,
    classification: z.infer<typeof ContentClassificationSchema>,
    platformContent: PlatformContentType,
  ): Promise<z.infer<typeof CharacterImprovementSchema>>

  /**
   * Apply improvements to character
   */
  protected applyImprovements(
    character: InferSelectModel<typeof charactersTable>,
    improvements: z.infer<typeof CharacterImprovementSchema>,
  ): InferSelectModel<typeof charactersTable> {
    const updated = { ...character }

    if (improvements.improvements.bio) {
      updated.bio = [...(updated.bio || []), ...improvements.improvements.bio]
    }

    if (improvements.improvements.lore) {
      updated.lore = [...(updated.lore || []), ...improvements.improvements.lore]
    }

    if (improvements.improvements.topics) {
      updated.topics = [
        ...new Set([...(updated.topics || []), ...improvements.improvements.topics]),
      ]
    }

    if (improvements.improvements.adjectives) {
      updated.adjectives = [
        ...new Set([...(updated.adjectives || []), ...improvements.improvements.adjectives]),
      ]
    }

    if (improvements.improvements.style) {
      updated.style = {
        all: [...(updated.style?.all || []), ...(improvements.improvements.style.all || [])],
        chat: [...(updated.style?.chat || []), ...(improvements.improvements.style.chat || [])],
        post: [...(updated.style?.post || []), ...(improvements.improvements.style.post || [])],
      }
    }

    if (improvements.improvements.postExamples) {
      updated.postExamples = [
        ...(updated.postExamples || []),
        ...improvements.improvements.postExamples,
      ]
    }

    return updated
  }

  /**
   * Create memories from a training iteration
   */
  protected async createIterationMemories(
    agentId: string,
    iteration: number,
    generatedContent: string[],
    realContent: string[],
    classification: z.infer<typeof ContentClassificationSchema>,
    improvements: z.infer<typeof CharacterImprovementSchema> | null,
  ): Promise<number> {
    let memoriesCreated = 0
    const platform = this.platformName.toLowerCase() as "twitter" | "linkedin"

    // Check if agent exists in database before creating memories
    try {
      const agentExists = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      })

      if (!agentExists) {
        logger.info(
          `Agent ${agentId} does not exist yet, skipping memory creation during ${platform} training`,
        )
        return 0
      }
    } catch (error) {
      logger.warn(
        `Could not verify agent existence for ${agentId}, skipping memory creation:`,
        error,
      )
      return 0
    }

    // Store successful generated content as post examples
    const successfulContent = generatedContent.filter((_, i) => {
      const classificationForContent = classification.classifications.find(
        (c) => c.contentIndex === i,
      )
      return (
        classificationForContent &&
        !classificationForContent.isReal &&
        classificationForContent.confidence < 0.6
      )
    })

    for (const content of successfulContent) {
      await this.memoryAdapter.createMemory({
        agentId,
        type: "post",
        content: {
          text: content,
          metadata: {
            source: `${platform}_training`,
            iteration,
            quality: "high",
            purpose: "example",
            platform,
          },
        },
        importance: 1.5,
        context: {
          platform,
          type: "topic",
          id: `${platform}_training_iteration_${iteration}`,
          metadata: {
            training: true,
            iteration,
            platform,
          },
        },
      })
      memoriesCreated++
    }

    // Store patterns learned
    if (classification.patterns.realContentPatterns.length > 0) {
      await this.memoryAdapter.createMemory({
        agentId,
        type: "knowledge",
        content: {
          text: `${this.platformName} writing patterns to emulate: ${classification.patterns.realContentPatterns.join("; ")}`,
          metadata: {
            source: `${platform}_training_analysis`,
            iteration,
            type: "style_patterns",
            platform,
          },
        },
        importance: 2.0,
        context: {
          platform,
          type: "topic",
          id: `${platform}_training_patterns_${iteration}`,
          metadata: {
            training: true,
            iteration,
            patternType: "style_patterns",
            platform,
          },
        },
      })
      memoriesCreated++
    }

    // Store improvements as system knowledge
    if (improvements) {
      await this.memoryAdapter.createMemory({
        agentId,
        type: "system",
        content: {
          text: `${this.platformName} character improvements applied: ${improvements.reasoning}`,
          metadata: {
            source: `${platform}_training_improvements`,
            iteration,
            improvements: improvements.improvements,
            platform,
          },
        },
        importance: 1.8,
        context: {
          platform,
          type: "topic",
          id: `${platform}_training_improvements_${iteration}`,
          metadata: {
            training: true,
            iteration,
            improvementType: "character_refinement",
            platform,
          },
        },
      })
      memoriesCreated++
    }

    return memoriesCreated
  }

  /**
   * Sample content randomly from the list
   */
  protected sampleContent(content: string[], count: number): string[] {
    const shuffled = [...content].sort(() => Math.random() - 0.5)
    return shuffled.slice(0, count)
  }

  /**
   * Evaluate content quality using LLM
   */
  protected async evaluateContentQuality(content: string[]): Promise<number[]> {
    const ContentQualitySchema = z.object({
      scores: z.array(z.number().min(0).max(1)).length(content.length),
      reasoning: z.string(),
    })

    const prompt = `Evaluate the quality of these generated ${this.platformName} ${this.contentType}s on a scale of 0.0 to 1.0, where 1.0 is the highest quality.

Consider these criteria for high-quality ${this.platformName} ${this.contentType}s:
${this.getQualityEvaluationCriteria()}

<${this.contentType}s>
${content.map((item, i) => `${i + 1}. ${item}`).join(this.getContentSeparator())}
</${this.contentType}s>

Provide a quality score (0.0-1.0) for each ${this.contentType} in the same order.`

    const response = await callLLM<z.infer<typeof ContentQualitySchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 1000,
      temperature: 0.3,
      apiKey: ANTHROPIC_KEY,
      zodSchema: ContentQualitySchema,
      maxTimeout: 120000,
    })

    if (!response) {
      throw new Error(`Failed to get quality scores from LLM for ${this.platformName}`)
    }

    return response.scores
  }

  /**
   * Get quality evaluation criteria - must be implemented by subclasses
   */
  protected abstract getQualityEvaluationCriteria(): string

  /**
   * Get content separator for display - must be implemented by subclasses
   */
  protected abstract getContentSeparator(): string
}

// =================================================================
// Twitter Training Client
// =================================================================

export class TwitterTrainingClient extends PlatformTrainingClient {
  protected contentType = "tweet"
  protected platformName = "Twitter"

  protected async generateContent(
    character: InferSelectModel<typeof charactersTable>,
    platformContent: PlatformContentType,
  ): Promise<string[]> {
    const prompt = `You are tasked with generating tweets that match the style and voice of ${character.name}.

<character>
${JSON.stringify(
  {
    name: character.name,
    bio: character.bio,
    lore: character.lore,
    topics: character.topics,
    adjectives: character.adjectives,
    style: character.style,
    postExamples: character.postExamples,
  },
  null,
  2,
)}
</character>

<target_user>
Username: ${platformContent.username}
Display Name: ${platformContent.displayName}
Bio: ${platformContent.bio || "No bio available"}
</target_user>

<example_tweets>
${platformContent.selectedContent
  .slice(0, 10)
  .map((tweet, i) => `${i + 1}. ${tweet}`)
  .join("\n")}
</example_tweets>

Generate 10 tweets that could have been written by this user. The tweets should:
1. Match their writing style, tone, and voice
2. Cover similar topics to what they normally tweet about
3. Use similar language patterns and expressions
4. Be the appropriate length for their typical tweets
5. Feel authentic and natural, not forced or artificial

Think carefully about what makes their tweets unique and replicate those patterns.`

    const response = await callLLM<z.infer<typeof ContentGenerationSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 5000,
      temperature: 0.8,
      apiKey: ANTHROPIC_KEY,
      zodSchema: ContentGenerationSchema,
      maxTimeout: 180000,
    })

    return response?.content || []
  }

  protected async classifyContent(
    generatedContent: string[],
    realContent: string[],
    character: InferSelectModel<typeof charactersTable>,
  ): Promise<z.infer<typeof ContentClassificationSchema>> {
    // Mix content randomly
    const mixedContent: { content: string; isReal: boolean; index: number }[] = []

    generatedContent.forEach((content, i) => {
      mixedContent.push({ content, isReal: false, index: i })
    })

    realContent.forEach((content, i) => {
      mixedContent.push({ content, isReal: true, index: i })
    })

    // Shuffle the array
    for (let i = mixedContent.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[mixedContent[i], mixedContent[j]] = [mixedContent[j], mixedContent[i]]
    }

    const prompt = `You are a detective trying to identify which tweets are real and which are AI-generated.

<character_info>
The AI is trying to imitate tweets from a user named ${character.name}.
</character_info>

<mixed_tweets>
${mixedContent.map((item, i) => `${i + 1}. ${item.content}`).join("\n")}
</mixed_tweets>

For each tweet, determine if it's REAL (written by the actual user) or GENERATED (written by AI).
Analyze patterns like:
- Writing style and voice consistency
- Topic authenticity
- Natural vs artificial language
- Typical tweet structure and length
- Unique expressions or patterns

Be thorough in your analysis and provide confidence scores for each classification.

IMPORTANT: 
- Confidence scores must be decimal values between 0 and 1 (e.g., 0.85 for 85% confidence, 0.92 for 92% confidence)
- Overall accuracy must also be a decimal between 0 and 1 (e.g., 0.75 for 75% accuracy)`

    const response = await callLLM<z.infer<typeof ContentClassificationSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 3000,
      temperature: 0.3,
      apiKey: ANTHROPIC_KEY,
      zodSchema: ContentClassificationSchema,
      maxTimeout: 240000,
    })

    if (!response) {
      throw new Error("Failed to classify tweets")
    }

    // Calculate actual accuracy
    let correct = 0
    response.classifications.forEach((classification: any, i: number) => {
      if (classification.isReal === mixedContent[i].isReal) {
        correct++
      }
    })

    response.overallAccuracy = correct / mixedContent.length

    return response
  }

  protected async generateCharacterImprovements(
    character: InferSelectModel<typeof charactersTable>,
    classification: z.infer<typeof ContentClassificationSchema>,
    platformContent: PlatformContentType,
  ): Promise<z.infer<typeof CharacterImprovementSchema>> {
    const prompt = `You need to improve the AI character to better match the real user's tweets.

<current_character>
${JSON.stringify(
  {
    name: character.name,
    bio: character.bio,
    lore: character.lore,
    topics: character.topics,
    adjectives: character.adjectives,
    style: character.style,
    postExamples: character.postExamples,
  },
  null,
  2,
)}
</current_character>

<classification_results>
Accuracy: ${classification.overallAccuracy} (The AI wants LOWER accuracy, meaning the detective can't tell the difference)

Real Tweet Patterns:
${classification.patterns.realContentPatterns.join("\n- ")}

Generated Tweet Patterns:
${classification.patterns.generatedContentPatterns.join("\n- ")}

Suggestions from Analysis:
${classification.patterns.suggestions.join("\n- ")}
</classification_results>

<real_user_info>
Username: ${platformContent.username}
Display Name: ${platformContent.displayName}
Bio: ${platformContent.bio || "No bio available"}

Sample Real Tweets:
${platformContent.selectedContent
  .slice(0, 5)
  .map((tweet, i) => `${i + 1}. ${tweet}`)
  .join("\n")}
</real_user_info>

Generate specific improvements to make the AI-generated tweets indistinguishable from real ones.
Focus on:
1. Adding specific phrases, expressions, or patterns the real user uses
2. Adjusting topics to match what they actually tweet about
3. Capturing their unique voice and personality traits
4. Adding style guidelines that reflect their writing patterns
5. Including example posts that showcase their typical content

Be specific and actionable in your improvements.`

    const response = await callLLM<z.infer<typeof CharacterImprovementSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 2000,
      temperature: 0.5,
      apiKey: ANTHROPIC_KEY,
      zodSchema: CharacterImprovementSchema,
      maxTimeout: 180000,
    })

    if (!response) {
      throw new Error("Failed to generate improvements")
    }

    return response
  }

  protected getQualityEvaluationCriteria(): string {
    return `- Natural, authentic language that sounds human
- Engaging content that would get likes/retweets
- Appropriate length and structure
- Clear, coherent messaging
- Avoids spam, promotion, or artificial-sounding language
- Shows personality and voice
- Uses appropriate tone and style`
  }

  protected getContentSeparator(): string {
    return "\n"
  }
}

// =================================================================
// LinkedIn Training Client
// =================================================================

export class LinkedInTrainingClient extends PlatformTrainingClient {
  protected contentType = "post"
  protected platformName = "LinkedIn"

  protected async generateContent(
    character: InferSelectModel<typeof charactersTable>,
    platformContent: PlatformContentType,
  ): Promise<string[]> {
    const prompt = `You are tasked with generating LinkedIn posts that match the style and voice of ${character.name}.

<character>
${JSON.stringify(
  {
    name: character.name,
    bio: character.bio,
    lore: character.lore,
    topics: character.topics,
    adjectives: character.adjectives,
    style: character.style,
    postExamples: character.postExamples,
  },
  null,
  2,
)}
</character>

<target_user>
Username: ${platformContent.username}
Display Name: ${platformContent.displayName}
Bio: ${platformContent.bio || "No bio available"}
</target_user>

<example_posts>
${platformContent.selectedContent
  .slice(0, 10)
  .map((post, i) => `${i + 1}. ${post}`)
  .join("\n\n")}
</example_posts>

Generate 10 LinkedIn posts that could have been written by this user. The posts should:
1. Match their professional writing style, tone, and voice
2. Cover similar topics to what they normally post about (industry insights, career advice, personal experiences, etc.)
3. Use similar language patterns, expressions, and formatting
4. Be appropriate length for LinkedIn (typically 150-300 words, but can be longer or shorter based on their style)
5. Include professional insights, storytelling, or thought leadership elements typical of LinkedIn
6. Feel authentic and natural, maintaining their unique professional voice
7. Use appropriate LinkedIn formatting (line breaks, emojis if they use them, hashtags if relevant)

Think carefully about what makes their LinkedIn presence unique - their industry focus, communication style, level of formality, use of storytelling, engagement with current events, etc.`

    const response = await callLLM<z.infer<typeof ContentGenerationSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 3000,
      temperature: 0.8,
      apiKey: ANTHROPIC_KEY,
      zodSchema: ContentGenerationSchema,
      maxTimeout: 180000,
    })

    return response?.content || []
  }

  protected async classifyContent(
    generatedContent: string[],
    realContent: string[],
    character: InferSelectModel<typeof charactersTable>,
  ): Promise<z.infer<typeof ContentClassificationSchema>> {
    // Mix content randomly
    const mixedContent: { content: string; isReal: boolean; index: number }[] = []

    generatedContent.forEach((content, i) => {
      mixedContent.push({ content, isReal: false, index: i })
    })

    realContent.forEach((content, i) => {
      mixedContent.push({ content, isReal: true, index: i })
    })

    // Shuffle the array
    for (let i = mixedContent.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[mixedContent[i], mixedContent[j]] = [mixedContent[j], mixedContent[i]]
    }

    const prompt = `You are a detective trying to identify which LinkedIn posts are real and which are AI-generated.

<character_info>
The AI is trying to imitate LinkedIn posts from a user named ${character.name}.
</character_info>

<mixed_posts>
${mixedContent.map((item, i) => `${i + 1}. ${item.content}`).join("\n\n---\n\n")}
</mixed_posts>

For each post, determine if it's REAL (written by the actual user) or GENERATED (written by AI).
Analyze patterns like:
- Professional writing style and voice consistency
- Industry-specific knowledge and insights
- Natural vs artificial language and storytelling
- Typical LinkedIn post structure and formatting
- Unique expressions, phrases, or professional perspectives
- Authentic personal experiences vs generic content
- Use of industry jargon, terminology, and current events
- Engagement patterns (questions, calls to action, etc.)

Be thorough in your analysis and provide confidence scores for each classification.

IMPORTANT: 
- Confidence scores must be decimal values between 0 and 1 (e.g., 0.85 for 85% confidence, 0.92 for 92% confidence)
- Overall accuracy must also be a decimal between 0 and 1 (e.g., 0.75 for 75% accuracy)`

    const response = await callLLM<z.infer<typeof ContentClassificationSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 4000,
      temperature: 0.3,
      apiKey: ANTHROPIC_KEY,
      zodSchema: ContentClassificationSchema,
      maxTimeout: 300000,
    })

    if (!response) {
      throw new Error("Failed to classify LinkedIn posts")
    }

    // Calculate actual accuracy
    let correct = 0
    response.classifications.forEach((classification: any, i: number) => {
      if (classification.isReal === mixedContent[i].isReal) {
        correct++
      }
    })

    response.overallAccuracy = correct / mixedContent.length

    return response
  }

  protected async generateCharacterImprovements(
    character: InferSelectModel<typeof charactersTable>,
    classification: z.infer<typeof ContentClassificationSchema>,
    platformContent: PlatformContentType,
  ): Promise<z.infer<typeof CharacterImprovementSchema>> {
    const prompt = `You need to improve the AI character to better match the real user's LinkedIn posts.

<current_character>
${JSON.stringify(
  {
    name: character.name,
    bio: character.bio,
    lore: character.lore,
    topics: character.topics,
    adjectives: character.adjectives,
    style: character.style,
    postExamples: character.postExamples,
  },
  null,
  2,
)}
</current_character>

<classification_results>
Accuracy: ${classification.overallAccuracy} (The AI wants LOWER accuracy, meaning the detective can't tell the difference)

Real Post Patterns:
${classification.patterns.realContentPatterns.join("\n- ")}

Generated Post Patterns:
${classification.patterns.generatedContentPatterns.join("\n- ")}

Suggestions from Analysis:
${classification.patterns.suggestions.join("\n- ")}
</classification_results>

<real_user_info>
Username: ${platformContent.username}
Display Name: ${platformContent.displayName}
Bio: ${platformContent.bio || "No bio available"}

Sample Real Posts:
${platformContent.selectedContent
  .slice(0, 5)
  .map((post, i) => `${i + 1}. ${post}`)
  .join("\n\n---\n\n")}
</real_user_info>

Generate specific improvements to make the AI-generated LinkedIn posts indistinguishable from real ones.
Focus on:
1. Adding specific professional phrases, expressions, or patterns the real user uses
2. Adjusting topics to match their industry focus and professional interests
3. Capturing their unique professional voice and leadership style
4. Adding style guidelines that reflect their LinkedIn writing patterns
5. Including example posts that showcase their typical professional content
6. Understanding their level of formality, use of storytelling, and engagement approach
7. Identifying industry-specific knowledge and perspectives they bring

Be specific and actionable in your improvements, considering LinkedIn's professional context.`

    const response = await callLLM<z.infer<typeof CharacterImprovementSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 2500,
      temperature: 0.5,
      apiKey: ANTHROPIC_KEY,
      zodSchema: CharacterImprovementSchema,
      maxTimeout: 180000,
    })

    if (!response) {
      throw new Error("Failed to generate LinkedIn improvements")
    }

    return response
  }

  protected getQualityEvaluationCriteria(): string {
    return `- Professional, authentic language that sounds genuinely human
- Engaging content that would get likes, comments, and shares
- Appropriate length and professional structure
- Clear, coherent messaging with valuable insights
- Avoids generic advice, spam, or artificial-sounding content
- Shows authentic professional personality and voice
- Uses appropriate professional tone and industry knowledge
- Demonstrates thought leadership or valuable perspective
- Includes relevant professional experiences or insights
- Shows understanding of LinkedIn's professional context`
  }

  protected getContentSeparator(): string {
    return "\n\n---\n\n"
  }
}

// =================================================================
// Factory Pattern
// =================================================================

export function createTrainingClient(platform: "twitter" | "linkedin"): PlatformTrainingClient {
  switch (platform) {
    case "twitter":
      return new TwitterTrainingClient()
    case "linkedin":
      return new LinkedInTrainingClient()
    default:
      throw new Error(`Unsupported platform: ${platform}`)
  }
}

// =================================================================
// Backward Compatibility Exports
// =================================================================

// TwitterTrainingClient is already exported above as a class declaration

// Legacy type exports for backward compatibility
export type RefinedTweet = {
  username: string
  twitterName: string
  bio: string | null
  selectedTweets: string[]
}

export type TrainingLoopInput_Legacy = {
  characterId: string
  userId: string
  realTweets: RefinedTweet
  agentId: string
}

// Legacy wrapper function for backward compatibility
export async function runTwitterTrainingLoop(input: TrainingLoopInput_Legacy): Promise<{
  success: boolean
  finalCharacter?: InferSelectModel<typeof charactersTable>
  iterations: any[]
  memoriesCreated: number
  error?: string
}> {
  const client = new TwitterTrainingClient()

  // Convert legacy input to new format
  const modernInput: TrainingLoopInput = {
    characterId: input.characterId,
    userId: input.userId,
    platformContent: {
      username: input.realTweets.username,
      displayName: input.realTweets.twitterName,
      bio: input.realTweets.bio,
      selectedContent: input.realTweets.selectedTweets,
      platform: "twitter" as const,
    },
    agentId: input.agentId,
  }

  return await client.runTrainingLoop(modernInput)
}
