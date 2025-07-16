import logger from "@squib/logger"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { agentsTable, charactersTable, db, eq, InferSelectModel, memoriesTable } from "@squib/db"
import callLLM from "@squib/llm"
import { z } from "zod"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { ContextManager } from "../../memory/context"
import { ANTHROPIC_KEY } from "../../index"

// Schema for refined LinkedIn post input
const RefinedLinkedInPostSchema = z.object({
  username: z.string(),
  linkedinName: z.string(),
  bio: z.string().nullable(),
  selectedPosts: z.array(z.string()),
})

export type RefinedLinkedInPost = z.infer<typeof RefinedLinkedInPostSchema>

// Schema for training loop input
const LinkedInTrainingLoopInputSchema = z.object({
  characterId: z.string().uuid(),
  userId: z.string().uuid(),
  realPosts: RefinedLinkedInPostSchema,
  agentId: z.string().uuid(),
})

export type LinkedInTrainingLoopInput = z.infer<typeof LinkedInTrainingLoopInputSchema>

// Schema for LLM responses
const LinkedInPostGenerationSchema = z.object({
  posts: z.array(z.string()).length(10),
  reasoning: z.string(),
})

const LinkedInPostClassificationSchema = z.object({
  classifications: z
    .array(
      z.object({
        postIndex: z.number(),
        isReal: z.boolean(),
        confidence: z
          .number()
          .min(0)
          .max(100)
          .transform((val) => (val > 1 ? val / 100 : val)),
        reasoning: z.string(),
      }),
    )
    .length(20),
  overallAccuracy: z
    .number()
    .min(0)
    .max(100)
    .transform((val) => (val > 1 ? val / 100 : val)),
  patterns: z.object({
    realPostPatterns: z.array(z.string()),
    generatedPostPatterns: z.array(z.string()),
    suggestions: z.array(z.string()),
  }),
})

const LinkedInCharacterImprovementSchema = z.object({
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

interface LinkedInTrainingIteration {
  iteration: number
  generatedPosts: string[]
  realPosts: string[]
  accuracy: number
  improvements: z.infer<typeof LinkedInCharacterImprovementSchema>
  timestamp: Date
}

export class LinkedInTrainingClient {
  private runtime: SigmaRuntime | null = null
  private memoryAdapter: MemoryAdapter
  private contextManager: ContextManager
  private iterations: LinkedInTrainingIteration[] = []

  constructor(runtime?: SigmaRuntime) {
    this.runtime = runtime || null
    this.memoryAdapter = new MemoryAdapter()
    this.contextManager = new ContextManager()
  }

  /**
   * Main training loop entry point
   */
  async runTrainingLoop(input: LinkedInTrainingLoopInput): Promise<{
    success: boolean
    finalCharacter?: InferSelectModel<typeof charactersTable>
    iterations: LinkedInTrainingIteration[]
    memoriesCreated: number
    error?: string
  }> {
    try {
      // Validate input
      const validatedInput = LinkedInTrainingLoopInputSchema.parse(input)

      // Check if we have enough posts for training
      if (
        !validatedInput.realPosts.selectedPosts ||
        validatedInput.realPosts.selectedPosts.length < 5
      ) {
        logger.warn(
          `Insufficient LinkedIn posts for training. Need at least 5 posts, got ${validatedInput.realPosts.selectedPosts?.length || 0}`,
        )
        return {
          success: false,
          iterations: [],
          memoriesCreated: 0,
          error: `Insufficient LinkedIn posts for training. Need at least 5 posts, got ${validatedInput.realPosts.selectedPosts?.length || 0}. Skipping training loop.`,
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
          `Professional AI assistant based on ${validatedInput.realPosts.linkedinName}`,
        ]
      }

      let currentCharacter = { ...character }
      let memoriesCreated = 0

      const agentId = validatedInput.agentId
      if (!agentId) {
        throw new Error("Agent ID is required for training")
      }

      logger.info(`Starting LinkedIn training loop for character ${validatedInput.characterId}`)

      // Run up to 5 iterations or until accuracy is low enough
      const MAX_ITERATIONS = 5
      const TARGET_ACCURACY = 0.6 // We want the LLM to be only 60% accurate

      for (let i = 0; i < MAX_ITERATIONS; i++) {
        logger.info(`Running LinkedIn training iteration ${i + 1}/${MAX_ITERATIONS}`)

        // Generate posts using current character
        logger.info(`Iteration ${i + 1}: Generating 10 LinkedIn posts`)
        const generatedPosts = await this.generatePosts(currentCharacter, validatedInput.realPosts)

        // Sample 10 real posts
        const sampledRealPosts = this.samplePosts(validatedInput.realPosts.selectedPosts, 10)

        // Mix and classify posts
        logger.info(`Iteration ${i + 1}: Mixing and classifying 20 posts (10 real + 10 generated)`)
        const classification = await this.classifyPosts(
          generatedPosts,
          sampledRealPosts,
          currentCharacter,
        )

        logger.info(`Iteration ${i + 1} accuracy: ${classification.overallAccuracy.toFixed(2)}`)

        // Generate improvements if accuracy is too high
        let improvements: z.infer<typeof LinkedInCharacterImprovementSchema> | null = null
        if (classification.overallAccuracy > TARGET_ACCURACY) {
          logger.info(
            `Iteration ${i + 1}: Accuracy too high (${classification.overallAccuracy.toFixed(2)}), generating improvements`,
          )
          improvements = await this.generateCharacterImprovements(
            currentCharacter,
            classification,
            validatedInput.realPosts,
          )

          // Apply improvements
          currentCharacter = this.applyImprovements(currentCharacter, improvements)
        }

        // Store iteration data
        this.iterations.push({
          iteration: i + 1,
          generatedPosts,
          realPosts: sampledRealPosts,
          accuracy: classification.overallAccuracy,
          improvements: improvements || { improvements: {}, reasoning: "No improvements needed" },
          timestamp: new Date(),
        })

        // Create memories from this iteration
        logger.info(`Iteration ${i + 1}: Creating memories from this iteration`)
        // Only create memories if we have a valid agent ID
        if (agentId) {
          const iterationMemories = await this.createIterationMemories(
            agentId,
            i + 1,
            generatedPosts,
            sampledRealPosts,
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
        `LinkedIn training loop completed after ${this.iterations.length} iterations. Created ${memoriesCreated} memories.`,
      )

      return {
        success: true,
        finalCharacter: currentCharacter,
        iterations: this.iterations,
        memoriesCreated,
      }
    } catch (error) {
      logger.error("LinkedIn training loop failed:", error)
      return {
        success: false,
        iterations: this.iterations,
        memoriesCreated: 0,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  /**
   * Generate LinkedIn posts using the current character
   */
  private async generatePosts(
    character: InferSelectModel<typeof charactersTable>,
    realPosts: RefinedLinkedInPost,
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
Username: ${realPosts.username}
Display Name: ${realPosts.linkedinName}
Bio: ${realPosts.bio || "No bio available"}
</target_user>

<example_posts>
${realPosts.selectedPosts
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

    const response = await callLLM<z.infer<typeof LinkedInPostGenerationSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 3000,
      temperature: 0.8,
      apiKey: ANTHROPIC_KEY,
      zodSchema: LinkedInPostGenerationSchema,
      maxTimeout: 180000,
    })

    return response?.posts || []
  }

  /**
   * Classify mixed real and generated LinkedIn posts
   */
  private async classifyPosts(
    generatedPosts: string[],
    realPosts: string[],
    character: InferSelectModel<typeof charactersTable>,
  ): Promise<z.infer<typeof LinkedInPostClassificationSchema>> {
    // Mix posts randomly
    const mixedPosts: { post: string; isReal: boolean; index: number }[] = []

    generatedPosts.forEach((post, i) => {
      mixedPosts.push({ post, isReal: false, index: i })
    })

    realPosts.forEach((post, i) => {
      mixedPosts.push({ post, isReal: true, index: i })
    })

    // Shuffle the array
    for (let i = mixedPosts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[mixedPosts[i], mixedPosts[j]] = [mixedPosts[j], mixedPosts[i]]
    }

    const prompt = `You are a detective trying to identify which LinkedIn posts are real and which are AI-generated.

<character_info>
The AI is trying to imitate LinkedIn posts from a user named ${character.name}.
</character_info>

<mixed_posts>
${mixedPosts.map((item, i) => `${i + 1}. ${item.post}`).join("\n\n---\n\n")}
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

    const response = await callLLM<z.infer<typeof LinkedInPostClassificationSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 4000,
      temperature: 0.3,
      apiKey: ANTHROPIC_KEY,
      zodSchema: LinkedInPostClassificationSchema,
      maxTimeout: 300000, // 5 minutes for longer content
    })

    if (!response) {
      throw new Error("Failed to classify LinkedIn posts")
    }

    // Calculate actual accuracy
    let correct = 0
    response.classifications.forEach((classification: any, i: number) => {
      if (classification.isReal === mixedPosts[i].isReal) {
        correct++
      }
    })

    response.overallAccuracy = correct / mixedPosts.length

    return response
  }

  /**
   * Generate character improvements based on classification results
   */
  private async generateCharacterImprovements(
    character: InferSelectModel<typeof charactersTable>,
    classification: z.infer<typeof LinkedInPostClassificationSchema>,
    realPosts: RefinedLinkedInPost,
  ): Promise<z.infer<typeof LinkedInCharacterImprovementSchema>> {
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
${classification.patterns.realPostPatterns.join("\n- ")}

Generated Post Patterns:
${classification.patterns.generatedPostPatterns.join("\n- ")}

Suggestions from Analysis:
${classification.patterns.suggestions.join("\n- ")}
</classification_results>

<real_user_info>
Username: ${realPosts.username}
Display Name: ${realPosts.linkedinName}
Bio: ${realPosts.bio || "No bio available"}

Sample Real Posts:
${realPosts.selectedPosts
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

    const response = await callLLM<z.infer<typeof LinkedInCharacterImprovementSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 2500,
      temperature: 0.5,
      apiKey: ANTHROPIC_KEY,
      zodSchema: LinkedInCharacterImprovementSchema,
      maxTimeout: 180000,
    })

    if (!response) {
      throw new Error("Failed to generate LinkedIn improvements")
    }

    return response
  }

  /**
   * Apply improvements to character
   */
  private applyImprovements(
    character: InferSelectModel<typeof charactersTable>,
    improvements: z.infer<typeof LinkedInCharacterImprovementSchema>,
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
  private async createIterationMemories(
    agentId: string,
    iteration: number,
    generatedPosts: string[],
    realPosts: string[],
    classification: z.infer<typeof LinkedInPostClassificationSchema>,
    improvements: z.infer<typeof LinkedInCharacterImprovementSchema> | null,
  ): Promise<number> {
    let memoriesCreated = 0

    // Check if agent exists in database before creating memories
    try {
      const agentExists = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      })

      if (!agentExists) {
        logger.info(
          `Agent ${agentId} does not exist yet, skipping memory creation during LinkedIn training`,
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

    // Store successful generated posts as post examples
    const successfulPosts = generatedPosts.filter((_, i) => {
      const classificationForPost = classification.classifications.find((c) => c.postIndex === i)
      return (
        classificationForPost &&
        !classificationForPost.isReal &&
        classificationForPost.confidence < 0.6
      )
    })

    for (const post of successfulPosts) {
      await this.memoryAdapter.createMemory({
        agentId,
        type: "post",
        content: {
          text: post,
          metadata: {
            source: "linkedin_training",
            iteration,
            quality: "high",
            purpose: "example",
            platform: "linkedin",
          },
        },
        importance: 1.5,
        context: {
          platform: "linkedin",
          type: "topic",
          id: `linkedin_training_iteration_${iteration}`,
          metadata: {
            training: true,
            iteration,
            platform: "linkedin",
          },
        },
      })
      memoriesCreated++
    }

    // Store patterns learned
    if (classification.patterns.realPostPatterns.length > 0) {
      await this.memoryAdapter.createMemory({
        agentId,
        type: "knowledge",
        content: {
          text: `LinkedIn writing patterns to emulate: ${classification.patterns.realPostPatterns.join("; ")}`,
          metadata: {
            source: "linkedin_training_analysis",
            iteration,
            type: "style_patterns",
            platform: "linkedin",
          },
        },
        importance: 2.0,
        context: {
          platform: "linkedin",
          type: "topic",
          id: `linkedin_training_patterns_${iteration}`,
          metadata: {
            training: true,
            iteration,
            patternType: "style_patterns",
            platform: "linkedin",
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
          text: `LinkedIn character improvements applied: ${improvements.reasoning}`,
          metadata: {
            source: "linkedin_training_improvements",
            iteration,
            improvements: improvements.improvements,
            platform: "linkedin",
          },
        },
        importance: 1.8,
        context: {
          platform: "linkedin",
          type: "topic",
          id: `linkedin_training_improvements_${iteration}`,
          metadata: {
            training: true,
            iteration,
            improvementType: "character_refinement",
            platform: "linkedin",
          },
        },
      })
      memoriesCreated++
    }

    return memoriesCreated
  }

  /**
   * Sample posts randomly from the list
   */
  private samplePosts(posts: string[], count: number): string[] {
    const shuffled = [...posts].sort(() => Math.random() - 0.5)
    return shuffled.slice(0, count)
  }

  /**
   * Select best examples from generated posts using LLM evaluation
   */
  private async selectBestExamples(posts: string[], count: number): Promise<string[]> {
    if (posts.length <= count) {
      return posts
    }

    try {
      const scores = await this.evaluatePostQuality(posts)

      // Combine posts with their scores and sort by quality
      const scoredPosts = posts.map((post, index) => ({
        post,
        score: scores[index] || 0,
      }))

      return scoredPosts
        .sort((a, b) => b.score - a.score)
        .slice(0, count)
        .map((item) => item.post)
    } catch (error) {
      logger.warn(
        "Failed to evaluate LinkedIn post quality with LLM, falling back to random selection",
        error,
      )
      return this.samplePosts(posts, count)
    }
  }

  /**
   * Evaluate LinkedIn post quality using Anthropic LLM
   */
  private async evaluatePostQuality(posts: string[]): Promise<number[]> {
    const LinkedInPostQualitySchema = z.object({
      scores: z.array(z.number().min(0).max(1)).length(posts.length),
      reasoning: z.string(),
    })

    const prompt = `Evaluate the quality of these generated LinkedIn posts on a scale of 0.0 to 1.0, where 1.0 is the highest quality.

Consider these criteria for high-quality LinkedIn posts:
- Professional, authentic language that sounds genuinely human
- Engaging content that would get likes, comments, and shares
- Appropriate length and professional structure
- Clear, coherent messaging with valuable insights
- Avoids generic advice, spam, or artificial-sounding content
- Shows authentic professional personality and voice
- Uses appropriate professional tone and industry knowledge
- Demonstrates thought leadership or valuable perspective
- Includes relevant professional experiences or insights
- Shows understanding of LinkedIn's professional context

<posts>
${posts.map((post, i) => `${i + 1}. ${post}`).join("\n\n---\n\n")}
</posts>

Provide a quality score (0.0-1.0) for each post in the same order, considering LinkedIn's professional context.`

    const response = await callLLM<z.infer<typeof LinkedInPostQualitySchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 1500,
      temperature: 0.3,
      apiKey: ANTHROPIC_KEY,
      zodSchema: LinkedInPostQualitySchema,
      maxTimeout: 120000,
    })

    if (!response) {
      throw new Error("Failed to get quality scores from LLM")
    }

    return response.scores
  }
}
