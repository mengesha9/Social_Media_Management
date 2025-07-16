import logger from "@squib/logger"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { agentsTable, charactersTable, db, eq, InferSelectModel, memoriesTable } from "@squib/db"
import callLLM from "@squib/llm"
import { z } from "zod"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { ContextManager } from "../../memory/context"
import { ANTHROPIC_KEY } from "../../index"

// Schema for refined tweet input
const RefinedTweetSchema = z.object({
  username: z.string(),
  twitterName: z.string(),
  bio: z.string().nullable(),
  selectedTweets: z.array(z.string()),
})

export type RefinedTweet = z.infer<typeof RefinedTweetSchema>

// Schema for training loop input
const TrainingLoopInputSchema = z.object({
  characterId: z.string().uuid(),
  userId: z.string().uuid(),
  realTweets: RefinedTweetSchema,
  agentId: z.string().uuid(),
})

export type TrainingLoopInput = z.infer<typeof TrainingLoopInputSchema>

// Schema for LLM responses
const TweetGenerationSchema = z.object({
  tweets: z.array(z.string()).length(10),
  reasoning: z.string(),
})

const TweetClassificationSchema = z.object({
  classifications: z
    .array(
      z.object({
        tweetIndex: z.number(),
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
    realTweetPatterns: z.array(z.string()),
    generatedTweetPatterns: z.array(z.string()),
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

interface TrainingIteration {
  iteration: number
  generatedTweets: string[]
  realTweets: string[]
  accuracy: number
  improvements: z.infer<typeof CharacterImprovementSchema>
  timestamp: Date
}

export class TwitterTrainingClient {
  private runtime: SigmaRuntime | null = null
  private memoryAdapter: MemoryAdapter
  private contextManager: ContextManager
  private iterations: TrainingIteration[] = []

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

      // Check if we have enough tweets for training
      if (
        !validatedInput.realTweets.selectedTweets ||
        validatedInput.realTweets.selectedTweets.length < 5
      ) {
        logger.warn(
          `Insufficient tweets for training. Need at least 5 tweets, got ${validatedInput.realTweets.selectedTweets?.length || 0}`,
        )
        return {
          success: false,
          iterations: [],
          memoriesCreated: 0,
          error: `Insufficient tweets for training. Need at least 5 tweets, got ${validatedInput.realTweets.selectedTweets?.length || 0}. Skipping training loop.`,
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
        character.bio = [`AI assistant based on ${validatedInput.realTweets.twitterName}`]
      }

      let currentCharacter = { ...character }
      let memoriesCreated = 0

      const agentId = validatedInput.agentId
      if (!agentId) {
        throw new Error("Agent ID is required for training")
      }

      logger.info(`Starting training loop for character ${validatedInput.characterId}`)

      // Run up to 5 iterations or until accuracy is low enough
      const MAX_ITERATIONS = 5
      const TARGET_ACCURACY = 0.6 // We want the LLM to be only 60% accurate

      for (let i = 0; i < MAX_ITERATIONS; i++) {
        logger.info(`Running training iteration ${i + 1}/${MAX_ITERATIONS}`)

        // Generate tweets using current character
        logger.info(`Iteration ${i + 1}: Generating 10 tweets`)
        const generatedTweets = await this.generateTweets(
          currentCharacter,
          validatedInput.realTweets,
        )

        // Sample 10 real tweets
        const sampledRealTweets = this.sampleTweets(validatedInput.realTweets.selectedTweets, 10)

        // Mix and classify tweets
        logger.info(`Iteration ${i + 1}: Mixing and classifying 20 tweets (10 real + 10 generated)`)
        const classification = await this.classifyTweets(
          generatedTweets,
          sampledRealTweets,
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
            validatedInput.realTweets,
          )

          // Apply improvements
          currentCharacter = this.applyImprovements(currentCharacter, improvements)
        }

        // Store iteration data
        this.iterations.push({
          iteration: i + 1,
          generatedTweets,
          realTweets: sampledRealTweets,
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
            generatedTweets,
            sampledRealTweets,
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
        `Training loop completed after ${this.iterations.length} iterations. Created ${memoriesCreated} memories.`,
      )

      return {
        success: true,
        finalCharacter: currentCharacter,
        iterations: this.iterations,
        memoriesCreated,
      }
    } catch (error) {
      logger.error("Training loop failed:", error)
      return {
        success: false,
        iterations: this.iterations,
        memoriesCreated: 0,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  /**
   * Generate tweets using the current character
   */
  private async generateTweets(
    character: InferSelectModel<typeof charactersTable>,
    realTweets: RefinedTweet,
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
Username: ${realTweets.username}
Display Name: ${realTweets.twitterName}
Bio: ${realTweets.bio || "No bio available"}
</target_user>

<example_tweets>
${realTweets.selectedTweets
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

    const response = await callLLM<z.infer<typeof TweetGenerationSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 2000,
      temperature: 0.8,
      apiKey: ANTHROPIC_KEY,
      zodSchema: TweetGenerationSchema,
      maxTimeout: 180000,
    })

    return response?.tweets || []
  }

  /**
   * Classify mixed real and generated tweets
   */
  private async classifyTweets(
    generatedTweets: string[],
    realTweets: string[],
    character: InferSelectModel<typeof charactersTable>,
  ): Promise<z.infer<typeof TweetClassificationSchema>> {
    // Mix tweets randomly
    const mixedTweets: { tweet: string; isReal: boolean; index: number }[] = []

    generatedTweets.forEach((tweet, i) => {
      mixedTweets.push({ tweet, isReal: false, index: i })
    })

    realTweets.forEach((tweet, i) => {
      mixedTweets.push({ tweet, isReal: true, index: i })
    })

    // Shuffle the array
    for (let i = mixedTweets.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[mixedTweets[i], mixedTweets[j]] = [mixedTweets[j], mixedTweets[i]]
    }

    const prompt = `You are a detective trying to identify which tweets are real and which are AI-generated.

<character_info>
The AI is trying to imitate tweets from a user named ${character.name}.
</character_info>

<mixed_tweets>
${mixedTweets.map((item, i) => `${i + 1}. ${item.tweet}`).join("\n")}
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

    const response = await callLLM<z.infer<typeof TweetClassificationSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 3000,
      temperature: 0.3,
      apiKey: ANTHROPIC_KEY,
      zodSchema: TweetClassificationSchema,
      maxTimeout: 240000, // 4 minutes
    })

    if (!response) {
      throw new Error("Failed to classify tweets")
    }

    // Calculate actual accuracy
    let correct = 0
    response.classifications.forEach((classification, i) => {
      if (classification.isReal === mixedTweets[i].isReal) {
        correct++
      }
    })

    response.overallAccuracy = correct / mixedTweets.length

    return response
  }

  /**
   * Generate character improvements based on classification results
   */
  private async generateCharacterImprovements(
    character: InferSelectModel<typeof charactersTable>,
    classification: z.infer<typeof TweetClassificationSchema>,
    realTweets: RefinedTweet,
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
${classification.patterns.realTweetPatterns.join("\n- ")}

Generated Tweet Patterns:
${classification.patterns.generatedTweetPatterns.join("\n- ")}

Suggestions from Analysis:
${classification.patterns.suggestions.join("\n- ")}
</classification_results>

<real_user_info>
Username: ${realTweets.username}
Display Name: ${realTweets.twitterName}
Bio: ${realTweets.bio || "No bio available"}

Sample Real Tweets:
${realTweets.selectedTweets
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

  /**
   * Apply improvements to character
   */
  private applyImprovements(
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
  private async createIterationMemories(
    agentId: string,
    iteration: number,
    generatedTweets: string[],
    realTweets: string[],
    classification: z.infer<typeof TweetClassificationSchema>,
    improvements: z.infer<typeof CharacterImprovementSchema> | null,
  ): Promise<number> {
    let memoriesCreated = 0

    // Check if agent exists in database before creating memories
    try {
      const agentExists = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      })

      if (!agentExists) {
        logger.info(`Agent ${agentId} does not exist yet, skipping memory creation during training`)
        return 0
      }
    } catch (error) {
      logger.warn(
        `Could not verify agent existence for ${agentId}, skipping memory creation:`,
        error,
      )
      return 0
    }

    // Store successful generated tweets as post examples
    const successfulTweets = generatedTweets.filter((_, i) => {
      const classificationForTweet = classification.classifications.find((c) => c.tweetIndex === i)
      return (
        classificationForTweet &&
        !classificationForTweet.isReal &&
        classificationForTweet.confidence < 0.6
      )
    })

    for (const tweet of successfulTweets) {
      await this.memoryAdapter.createMemory({
        agentId,
        type: "post",
        content: {
          text: tweet,
        },
        importance: 1.5,
        context: {
          platform: "twitter",
          type: "topic",
          id: `training_iteration_${iteration}`,
          metadata: {
            training: true,
            iteration,
          },
        },
        metadata: {
          source: "training_improvements",
          iteration,
          improvements: improvements?.improvements,
        },
      })
      memoriesCreated++
    }

    // Store patterns learned
    if (classification.patterns.realTweetPatterns.length > 0) {
      await this.memoryAdapter.createMemory({
        agentId,
        type: "knowledge",
        content: {
          text: `Writing patterns to emulate: ${classification.patterns.realTweetPatterns.join("; ")}`,
        },
        importance: 2.0,
        context: {
          platform: "twitter",
          type: "topic",
          id: `training_patterns_${iteration}`,
          metadata: {
            training: true,
            iteration,
            patternType: "style_patterns",
          },
        },
        metadata: {
          source: "training_improvements",
          iteration,
          improvements: improvements?.improvements,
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
          text: `Character improvements applied: ${improvements.reasoning}`,
        },
        importance: 1.8,
        context: {
          platform: "twitter",
          type: "topic",
          id: `training_improvements_${iteration}`,
          metadata: {
            training: true,
            iteration,
            improvementType: "character_refinement",
          },
        },
        metadata: {
          source: "training_improvements",
          iteration,
          improvements: improvements.improvements,
        },
      })
      memoriesCreated++
    }

    return memoriesCreated
  }

  /**
   * Sample tweets randomly from the list
   */
  private sampleTweets(tweets: string[], count: number): string[] {
    const shuffled = [...tweets].sort(() => Math.random() - 0.5)
    return shuffled.slice(0, count)
  }

  /**
   * Select best examples from generated tweets using LLM evaluation
   */
  private async selectBestExamples(tweets: string[], count: number): Promise<string[]> {
    if (tweets.length <= count) {
      return tweets
    }

    try {
      const scores = await this.evaluateTweetQuality(tweets)

      // Combine tweets with their scores and sort by quality
      const scoredTweets = tweets.map((tweet, index) => ({
        tweet,
        score: scores[index] || 0,
      }))

      return scoredTweets
        .sort((a, b) => b.score - a.score)
        .slice(0, count)
        .map((item) => item.tweet)
    } catch (error) {
      logger.warn(
        "Failed to evaluate tweet quality with LLM, falling back to random selection",
        error,
      )
      return this.sampleTweets(tweets, count)
    }
  }

  /**
   * Evaluate tweet quality using Anthropic LLM
   */
  private async evaluateTweetQuality(tweets: string[]): Promise<number[]> {
    const TweetQualitySchema = z.object({
      scores: z.array(z.number().min(0).max(1)).length(tweets.length),
      reasoning: z.string(),
    })

    const prompt = `Evaluate the quality of these generated tweets on a scale of 0.0 to 1.0, where 1.0 is the highest quality.

Consider these criteria for high-quality tweets:
- Natural, authentic language that sounds human
- Engaging content that would get likes/retweets
- Appropriate length and structure
- Clear, coherent messaging
- Avoids spam, promotion, or artificial-sounding language
- Shows personality and voice
- Uses appropriate tone and style

<tweets>
${tweets.map((tweet, i) => `${i + 1}. ${tweet}`).join("\n")}
</tweets>

Provide a quality score (0.0-1.0) for each tweet in the same order.`

    const response = await callLLM<z.infer<typeof TweetQualitySchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 1000,
      temperature: 0.3,
      apiKey: ANTHROPIC_KEY,
      zodSchema: TweetQualitySchema,
      maxTimeout: 120000,
    })

    if (!response) {
      throw new Error("Failed to get quality scores from LLM")
    }

    return response.scores
  }
}
