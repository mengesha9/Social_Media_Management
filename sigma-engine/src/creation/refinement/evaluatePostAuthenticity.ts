import callLLM from "@squib/llm"
import logger from "@squib/logger"
import z from "zod"

const evaluationSchema = z.object({
  predictions: z.array(
    z.object({
      postIndex: z.number(),
      isAI: z.boolean(),
      confidence: z.number().min(0).max(1),
      reasoning: z.string(),
      patterns: z.array(z.string()),
    }),
  ),
  overallAnalysis: z.object({
    commonAIPatterns: z.array(z.string()),
    commonHumanPatterns: z.array(z.string()),
    distinguishingFactors: z.array(z.string()),
  }),
})

/**
 * Evaluate a mixed set of posts to identify which are AI-generated
 */
export default async function evaluatePostAuthenticity(
  posts: string[],
  targetUserName: string,
): Promise<z.infer<typeof evaluationSchema>> {
  try {
    const prompt = buildEvaluationPrompt(posts, targetUserName)

    const response = await callLLM<z.infer<typeof evaluationSchema>>(prompt, {
      apiKey: process.env.GROQ_API_KEY || process.env.ANTHROPIC_API_KEY!,
      provider: "groq",
      modelSize: "small",
      maxTokens: 4000,
      temperature: 0.3, // Lower temperature for more consistent analysis
      zodSchema: evaluationSchema,
      tracking: {
        flowId: `evaluate-auth-${Date.now()}`,
        flowType: "single-step",
        step: 1,
        userId: process.env.SQU1B_USER_ID || "system",
        tags: ["sigma-engine", "evaluation"],
      },
    })

    if (!response || !response.predictions) {
      throw new Error("Invalid response from evaluation LLM")
    }

    // Validate that we have predictions for all posts
    if (response.predictions.length !== posts.length) {
      throw new Error(`Expected ${posts.length} predictions, got ${response.predictions.length}`)
    }

    logger.info(
      `[evaluatePostAuthenticity] Evaluated ${posts.length} posts, identified ${
        response.predictions.filter((p) => p.isAI).length
      } as AI-generated`,
    )

    return response
  } catch (error) {
    logger.error("[evaluatePostAuthenticity] Error evaluating posts:", error)
    throw error
  }
}

function buildEvaluationPrompt(posts: string[], targetUserName: string): string {
  const postsFormatted = posts.map((post, index) => `Post ${index + 1}:\n"${post}"`).join("\n\n")

  return `You are an expert at detecting AI-generated content versus authentic human-written tweets. You will be shown a collection of tweets that are allegedly from ${targetUserName}. Some of these tweets are genuine tweets from this person, while others are AI-generated attempts to mimic their style.

Your task is to analyze each tweet and determine which ones are likely AI-generated versus authentic.

<tweets>
${postsFormatted}
</tweets>

For each tweet, analyze and determine:
1. Whether it's likely AI-generated or authentic human-written
2. Your confidence level (0.0 to 1.0)
3. Specific reasoning for your determination
4. Patterns or characteristics that led to your conclusion

Look for these potential indicators:

AI-Generated Indicators:
- Overly polished or formulaic structure
- Generic statements that could apply to anyone
- Lack of personal anecdotes or specific details
- Unnaturally consistent tone throughout
- Over-explanation of simple concepts
- Trying too hard to sound casual or authentic
- Repetitive phrase patterns
- Missing the subtle inconsistencies of human writing
- Too perfect grammar/punctuation for casual Twitter

Authentic Human Indicators:
- Natural variations in tone and energy
- Specific personal references or experiences
- Genuine emotional responses
- Typos or casual language quirks
- Inside jokes or references to ongoing conversations
- Time-specific references or reactions
- Natural topic transitions
- Authentic personality quirks
- Stream-of-consciousness elements

Remember: Good AI can mimic many human traits, but often lacks the genuine spontaneity and contextual awareness of real human tweets. Look for subtle differences in authenticity rather than obvious technical flaws.

Provide your analysis in a structured format with predictions for each post and an overall analysis of patterns you observed.`
}
