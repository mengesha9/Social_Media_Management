import logger from "@squib/logger"
import { CharacterFile } from "./client"
import callLLM from "@squib/llm"
import z from "zod"
import { ANTHROPIC_KEY } from "../index"
import {
  db,
  eq,
  postFeedbackDisplayTable,
  InferSelectModel,
  and,
  inArray,
  onboardingTable,
  ProgressData,
} from "@squib/db"

export interface PostFeedback {
  rowId: string
  approved: boolean
  feedback?: string
}

export interface FeedbackAnalysis {
  overallSentiment: "positive" | "negative" | "mixed"
  keyThemes: string[]
  specificIssues: {
    category: "tone" | "content" | "style" | "length" | "topic" | "format" | "other"
    issue: string
    severity: "low" | "medium" | "high"
    examples: string[]
  }[]
  improvements: {
    property: keyof CharacterFile
    currentIssue: string
    suggestedChange: string
    confidence: number
  }[]
  patterns: {
    pattern: string
    occurrences: number
    sentiment: "positive" | "negative"
  }[]
}

export interface CharacterImprovementInstructions {
  analysis: FeedbackAnalysis
  instructions: {
    property: keyof CharacterFile
    action: "add" | "remove" | "modify" | "replace"
    target?: string | string[] | any
    reason: string
    priority: "low" | "medium" | "high"
    examples?: string[]
  }[]
}

export class CharacterFeedbackService {
  private lastProgressUpdate: number = 0
  private progressUpdateInterval: number = 5000 // 5 seconds minimum between updates
  private progressObject: ProgressData = []

  /**
   * Initialize progress tracking for refinement
   */
  private async initializeRefinementProgress(agentId: string): Promise<void> {
    this.progressObject = [
      {
        label: "Processing Feedback",
        name: "processingFeedback",
        data: [
          {
            label: "Analyzing user feedback",
            name: "analyzingFeedback",
            progress: 0,
          },
          {
            label: "Identifying improvement areas",
            name: "identifyingImprovements",
            progress: 0,
          },
        ],
      },
      {
        label: "Updating Persona",
        name: "updatingPersona",
        data: [
          {
            label: "Applying feedback to character",
            name: "applyingFeedback",
            progress: 0,
          },
          {
            label: "Validating changes",
            name: "validatingChanges",
            progress: 0,
          },
          {
            label: "Optimizing character consistency",
            name: "optimizingConsistency",
            progress: 0,
          },
        ],
      },
      {
        label: "Generating New Content",
        name: "generatingContent",
        data: [
          {
            label: "Creating new posts",
            name: "creatingPosts",
            progress: 0,
          },
          {
            label: "Creating new replies",
            name: "creatingReplies",
            progress: 0,
          },
          {
            label: "Finalizing content",
            name: "finalizingContent",
            progress: 0,
          },
        ],
      },
    ]

    // Store initial progress
    await this.updateRefinementProgress(agentId, "processingFeedback", "analyzingFeedback", 0.1)
  }

  /**
   * Update refinement progress in database
   */
  private async updateRefinementProgress(
    agentId: string,
    sectionName: string,
    itemName: string,
    progress: number,
    error?: string,
  ): Promise<void> {
    const now = Date.now()

    // Update local progress object
    this.progressObject = this.progressObject.map((section) => {
      if (section.name === sectionName) {
        return {
          ...section,
          data: section.data.map((item) => {
            if (item.name === itemName) {
              return {
                ...item,
                progress: Math.min(1, Math.max(0, progress)),
                ...(error && { error }),
              }
            }
            return item
          }),
        }
      }
      return section
    })

    // Only update database if enough time has passed
    if (now - this.lastProgressUpdate < this.progressUpdateInterval) {
      return
    }

    try {
      // Find onboarding record by agentId
      const onboarding = await db.query.onboardingTable.findFirst({
        where: eq(onboardingTable.agentId, agentId),
      })

      if (!onboarding) {
        logger.error(`[CharacterFeedbackService] No onboarding found for agent ${agentId}`)
        return
      }

      // Update database with new progress
      await db
        .update(onboardingTable)
        .set({
          generationStepData: this.progressObject,
          updatedAt: new Date(),
        })
        .where(eq(onboardingTable.id, onboarding.id))

      this.lastProgressUpdate = now
      logger.info(
        `[CharacterFeedbackService] Updated refinement progress: ${sectionName}/${itemName} = ${(progress * 100).toFixed(0)}%`,
      )
    } catch (error) {
      logger.error(`[CharacterFeedbackService] Failed to update progress:`, error)
    }
  }

  /**
   * Analyze feedback from multiple posts and generate improvement instructions
   */
  async analyzeFeedback(
    feedbackItems: PostFeedback[],
    characterFile: CharacterFile,
    agentId: string,
  ): Promise<CharacterImprovementInstructions> {
    try {
      logger.info(`Analyzing feedback for ${feedbackItems.length} posts`)

      // Initialize progress tracking
      await this.initializeRefinementProgress(agentId)

      // Get the actual posts from the database
      const rowIds = feedbackItems.map((item) => item.rowId)
      const posts = await db.query.postFeedbackDisplayTable.findMany({
        where: and(
          eq(postFeedbackDisplayTable.agentId, agentId),
          inArray(postFeedbackDisplayTable.id, rowIds),
        ),
      })

      if (posts.length === 0) {
        throw new Error("No posts found for the given row IDs")
      }

      // Create a map of feedback by row ID
      const feedbackMap = new Map(feedbackItems.map((item) => [item.rowId, item]))

      // Update progress - starting analysis
      await this.updateRefinementProgress(agentId, "processingFeedback", "analyzingFeedback", 0.3)

      // Separate approved and rejected posts with feedback
      const rejectedPosts = posts.filter((post) => {
        const feedback = feedbackMap.get(post.id)
        return feedback && !feedback.approved && feedback.feedback
      })

      const approvedPosts = posts.filter((post) => {
        const feedback = feedbackMap.get(post.id)
        return feedback && feedback.approved
      })

      // Update progress - analyzing feedback
      await this.updateRefinementProgress(agentId, "processingFeedback", "analyzingFeedback", 0.6)

      // Analyze the feedback using LLM
      const analysis = await this.performFeedbackAnalysis(
        characterFile,
        posts.map((post) => ({
          post: post.post,
          thought: post.thought,
          topic: post.topic,
          adjective: post.selectedAdjective,
          approved: feedbackMap.get(post.id)?.approved || false,
          feedback: feedbackMap.get(post.id)?.feedback,
        })),
      )

      // Update progress - analysis complete
      await this.updateRefinementProgress(agentId, "processingFeedback", "analyzingFeedback", 1)
      await this.updateRefinementProgress(
        agentId,
        "processingFeedback",
        "identifyingImprovements",
        0.3,
      )

      // Generate improvement instructions
      const instructions = await this.generateImprovementInstructions(analysis, characterFile)

      // Update progress - improvements identified
      await this.updateRefinementProgress(
        agentId,
        "processingFeedback",
        "identifyingImprovements",
        1,
      )

      return {
        analysis,
        instructions,
      }
    } catch (error) {
      logger.error("Failed to analyze feedback:", error)
      throw error
    }
  }

  /**
   * Perform deep analysis of the feedback using LLM
   */
  private async performFeedbackAnalysis(
    characterFile: CharacterFile,
    feedbackData: Array<{
      post: string
      thought: string
      topic: string
      adjective: string
      approved: boolean
      feedback?: string
    }>,
  ): Promise<FeedbackAnalysis> {
    const analysisSchema = z.object({
      overallSentiment: z.enum(["positive", "negative", "mixed"]),
      keyThemes: z.array(z.string()),
      specificIssues: z.array(
        z.object({
          category: z.enum(["tone", "content", "style", "length", "topic", "format", "other"]),
          issue: z.string(),
          severity: z.enum(["low", "medium", "high"]),
          examples: z.array(z.string()),
        }),
      ),
      improvements: z.array(
        z.object({
          property: z.enum([
            "system",
            "bio",
            "lore",
            "knowledge",
            "messageExamples",
            "postExamples",
            "topics",
            "style",
            "adjectives",
          ]),
          currentIssue: z.string(),
          suggestedChange: z.string(),
          confidence: z.number(),
        }),
      ),
      patterns: z.array(
        z.object({
          pattern: z.string(),
          occurrences: z.number(),
          sentiment: z.enum(["positive", "negative"]),
        }),
      ),
    })

    const prompt = `You are an expert at analyzing user feedback on AI-generated content and identifying patterns for character improvement.

<character_file>
${JSON.stringify(characterFile, null, 2)}
</character_file>

<feedback_data>
${JSON.stringify(feedbackData, null, 2)}
</feedback_data>

Analyze the feedback data and identify:

1. **Overall Sentiment**: Is the feedback generally positive, negative, or mixed?

2. **Key Themes**: What are the main themes in the feedback (both positive and negative)?

3. **Specific Issues**: Identify specific problems mentioned in the feedback, categorize them, and rate their severity.

4. **Improvements**: Based on the feedback, what specific improvements should be made to the character file? Be specific about which properties to change and how.

5. **Patterns**: What patterns do you see in the approved vs rejected posts? What works and what doesn't?

Focus especially on:
- Tone and style issues
- Content appropriateness
- Topic relevance
- Character consistency
- Platform-specific considerations

Provide a comprehensive analysis that will guide character improvement.`

    const response = await callLLM<z.infer<typeof analysisSchema>>(prompt, {
      apiKey: ANTHROPIC_KEY,
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 8000,
      maxTimeout: 60000,
      temperature: 0.7,
      zodSchema: analysisSchema,
    })

    if (!response) {
      throw new Error("Failed to analyze feedback")
    }

    return response
  }

  /**
   * Generate specific instructions for improving the character file
   */
  private async generateImprovementInstructions(
    analysis: FeedbackAnalysis,
    characterFile: CharacterFile,
  ): Promise<CharacterImprovementInstructions["instructions"]> {
    const instructionSchema = z.object({
      instructions: z.array(
        z.object({
          property: z.enum([
            "system",
            "bio",
            "lore",
            "knowledge",
            "messageExamples",
            "postExamples",
            "topics",
            "style",
            "adjectives",
          ]),
          action: z.enum(["add", "remove", "modify", "replace"]),
          target: z.any(), // Will be string for system, array for most properties, object for style
          reason: z.string(),
          priority: z.enum(["low", "medium", "high"]),
          examples: z.array(z.string()).optional(),
        }),
      ),
    })

    const prompt = `Based on the feedback analysis, generate specific instructions for improving the character file.

<current_character>
${JSON.stringify(characterFile, null, 2)}
</current_character>

<feedback_analysis>
${JSON.stringify(analysis, null, 2)}
</feedback_analysis>

Generate actionable instructions that:
1. Address the specific issues identified in the analysis
2. Are concrete and implementable
3. Preserve what's working well (from approved posts)
4. Fix what's not working (from rejected posts)
5. Are prioritized by impact

For each instruction:
- Specify the exact property to change
- Define the action (add/remove/modify/replace)
- Provide the ACTUAL target value(s), not a description
- Explain the reason based on feedback
- Set priority (high for critical issues, medium for improvements, low for nice-to-haves)
- Include examples where helpful

CRITICAL: The "target" field must contain the ACTUAL content to be added/modified/replaced:
- For "system" property: provide the full new system prompt text
- For array properties (bio, lore, knowledge, topics, adjectives, postExamples): provide an array of actual strings
- For "messageExamples": provide an array of message example arrays
- For "style": provide an object with "all", "chat", and/or "post" arrays
- For "postExamples" with replace action: provide the complete array of new post examples without emojis/hashtags

DO NOT provide descriptive text like "All current post examples" or "Platform-specific guidelines". 
Provide the ACTUAL content that should be in the character file.

Focus on making changes that will directly address the user's feedback while maintaining character consistency.`

    const response = await callLLM<z.infer<typeof instructionSchema>>(prompt, {
      apiKey: ANTHROPIC_KEY,
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 6000,
      maxTimeout: 60000,
      temperature: 0.6,
      zodSchema: instructionSchema,
    })

    if (!response || !response.instructions) {
      throw new Error("Failed to generate improvement instructions")
    }

    return response.instructions
  }

  /**
   * Extract feedback patterns for future reference
   */
  async extractFeedbackPatterns(
    feedbackItems: PostFeedback[],
    posts: InferSelectModel<typeof postFeedbackDisplayTable>[],
  ): Promise<
    Array<{
      pattern: string
      type: "positive" | "negative"
      confidence: number
      examples: string[]
    }>
  > {
    const patterns: Array<{
      pattern: string
      type: "positive" | "negative"
      confidence: number
      examples: string[]
    }> = []

    // Group feedback by approval status
    const approvedExamples: string[] = []
    const rejectedExamples: Array<{ post: string; feedback: string }> = []

    posts.forEach((post) => {
      const feedback = feedbackItems.find((f) => f.rowId === post.id)
      if (feedback) {
        if (feedback.approved) {
          approvedExamples.push(post.post)
        } else if (feedback.feedback) {
          rejectedExamples.push({
            post: post.post,
            feedback: feedback.feedback,
          })
        }
      }
    })

    // Extract patterns from approved posts
    if (approvedExamples.length >= 2) {
      patterns.push({
        pattern: "Posts that were approved tend to be engaging and on-topic",
        type: "positive",
        confidence: 0.8,
        examples: approvedExamples.slice(0, 3),
      })
    }

    // Extract patterns from rejected posts
    const feedbackThemes = new Map<string, number>()
    rejectedExamples.forEach(({ feedback }) => {
      // Simple pattern extraction based on keywords
      if (feedback.toLowerCase().includes("formal")) {
        feedbackThemes.set("formality", (feedbackThemes.get("formality") || 0) + 1)
      }
      if (feedback.toLowerCase().includes("technical")) {
        feedbackThemes.set("technical", (feedbackThemes.get("technical") || 0) + 1)
      }
      if (feedback.toLowerCase().includes("casual")) {
        feedbackThemes.set("casual", (feedbackThemes.get("casual") || 0) + 1)
      }
    })

    feedbackThemes.forEach((count, theme) => {
      if (count >= 2) {
        patterns.push({
          pattern: `Multiple posts were rejected for being too ${theme}`,
          type: "negative",
          confidence: count / rejectedExamples.length,
          examples: rejectedExamples
            .filter(({ feedback }) => feedback.toLowerCase().includes(theme))
            .slice(0, 3)
            .map(({ post }) => post),
        })
      }
    })

    return patterns
  }
}
