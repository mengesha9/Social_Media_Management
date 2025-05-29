import Together from "together-ai"
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets"
import { applyRefinementsToCharacterFile } from "./applyToCharacterFile"

const togetherKey = process.env.TOGETHER_API_KEY

if (!togetherKey) {
  console.error("TOGETHER_API_KEY is not set")
  process.exit(1)
}

// Initialize Together API client
const together = new Together({
  apiKey: togetherKey,
})

type Tweet = string
type SimilarityResult = {
  overallScore: number
  detailedScores: {
    cosineSimilarity: number
    lengthSimilarity: number
    styleSimilarity: number
  }
  analyses: {
    realTweetStats: TweetStats
    generatedTweetStats: TweetStats
    discrepancies: Discrepancy[]
  }
}

type TweetStats = {
  avgLength: number
  hashtagFrequency: number
  emojiFrequency: number
  punctuationPatterns: Record<string, number>
  capitalizationRatio: number
}

type Discrepancy = {
  aspect: string
  realValue: any
  generatedValue: any
  significance: number
  relatedCharacterFileFields: (keyof TargetCharacterAttributes)[]
}

export type RefinementSuggestion = {
  field: keyof TargetCharacterAttributes
  currentValue: any
  suggestedChange: string
  reasoning: string
  priority: "high" | "medium" | "low"
}

/**
 * Main function to assess similarity between real and generated tweets
 */
export async function assessTweetSimilarity(
  realTweets: Tweet[],
  generatedTweets: Tweet[]
): Promise<SimilarityResult> {
  // Calculate basic statistics for each tweet set
  const realStats = calculateTweetStats(realTweets)
  const generatedStats = calculateTweetStats(generatedTweets)

  // Calculate cosine similarity using embeddings from Together API
  const cosineSimilarity = await calculateEmbeddingCosineSimilarity(
    realTweets,
    generatedTweets,
    together
  )

  // Calculate length similarity
  const lengthSimilarity =
    1 -
    Math.abs(realStats.avgLength - generatedStats.avgLength) /
      Math.max(realStats.avgLength, generatedStats.avgLength)

  // Calculate style similarity (punctuation, capitalization, emoji usage)
  const styleSimilarity = calculateStyleSimilarity(realStats, generatedStats)

  // Identify discrepancies
  const discrepancies = identifyDiscrepancies(realStats, generatedStats)

  // Calculate overall score (weighted average of individual scores)
  const overallScore =
    cosineSimilarity * 0.6 + lengthSimilarity * 0.2 + styleSimilarity * 0.2

  return {
    overallScore,
    detailedScores: {
      cosineSimilarity,
      lengthSimilarity,
      styleSimilarity,
    },
    analyses: {
      realTweetStats: realStats,
      generatedTweetStats: generatedStats,
      discrepancies,
    },
  }
}

/**
 * Calculate tweet statistics
 */
function calculateTweetStats(tweets: Tweet[]): TweetStats {
  const totalChars = tweets.reduce((sum, tweet) => sum + tweet.length, 0)

  // Count hashtags
  const hashtagCount = tweets.reduce(
    (count, tweet) => count + (tweet.match(/#\w+/g) || []).length,
    0
  )

  // Count emojis (simplified - would need a proper emoji regex in production)
  const emojiCount = tweets.reduce(
    (count, tweet) => count + (tweet.match(/[\p{Emoji}]/gu) || []).length,
    0
  )

  // Analyze punctuation patterns
  const punctuationPatterns: Record<string, number> = {
    exclamation:
      tweets.reduce(
        (count, tweet) => count + (tweet.match(/!+/g) || []).length,
        0
      ) / tweets.length,
    question:
      tweets.reduce(
        (count, tweet) => count + (tweet.match(/\?+/g) || []).length,
        0
      ) / tweets.length,
    ellipsis:
      tweets.reduce(
        (count, tweet) => count + (tweet.match(/\.{3,}/g) || []).length,
        0
      ) / tweets.length,
  }

  // Analyze capitalization
  const uppercaseChars = tweets.reduce(
    (count, tweet) => count + (tweet.match(/[A-Z]/g) || []).length,
    0
  )
  const alphabeticChars = tweets.reduce(
    (count, tweet) => count + (tweet.match(/[a-zA-Z]/g) || []).length,
    0
  )

  return {
    avgLength: totalChars / tweets.length,
    hashtagFrequency: hashtagCount / tweets.length,
    emojiFrequency: emojiCount / tweets.length,
    punctuationPatterns,
    capitalizationRatio:
      alphabeticChars > 0 ? uppercaseChars / alphabeticChars : 0,
  }
}

/**
 * Calculate cosine similarity using embeddings from Together API
 */
async function calculateEmbeddingCosineSimilarity(
  realTweets: Tweet[],
  generatedTweets: Tweet[],
  together: Together
): Promise<number> {
  // Combine real tweets and generated tweets into single texts
  const realText = realTweets.join(" ")
  const generatedText = generatedTweets.join(" ")

  try {
    // Get embeddings for both sets of tweets
    const embeddings = await together.embeddings.create({
      model: "togethercomputer/m2-bert-80M-8k-retrieval",
      input: [realText, generatedText],
    })

    const realEmbedding = embeddings.data[0].embedding
    const generatedEmbedding = embeddings.data[1].embedding

    // Calculate cosine similarity
    return cosineSimilarity(realEmbedding, generatedEmbedding)
  } catch (error) {
    console.error("Error generating embeddings:", error)
    // Fallback to a simple word overlap similarity if API fails
    return calculateSimpleOverlapSimilarity(realTweets, generatedTweets)
  }
}

/**
 * Calculate cosine similarity between two vectors
 */
function cosineSimilarity(vecA: number[], vecB: number[]): number {
  const dotProduct = vecA.reduce((sum, val, i) => sum + val * vecB[i], 0)
  const magnitudeA = Math.sqrt(vecA.reduce((sum, val) => sum + val * val, 0))
  const magnitudeB = Math.sqrt(vecB.reduce((sum, val) => sum + val * val, 0))

  return dotProduct / (magnitudeA * magnitudeB)
}

/**
 * Fallback similarity calculation based on word overlap
 */
function calculateSimpleOverlapSimilarity(
  realTweets: Tweet[],
  generatedTweets: Tweet[]
): number {
  const realWords = new Set(
    realTweets
      .flatMap((tweet) => tweet.toLowerCase().split(/\s+/))
      .filter(Boolean)
  )

  const generatedWords = new Set(
    generatedTweets
      .flatMap((tweet) => tweet.toLowerCase().split(/\s+/))
      .filter(Boolean)
  )

  const intersection = new Set(
    [...realWords].filter((word) => generatedWords.has(word))
  )

  const union = new Set([...realWords, ...generatedWords])

  return intersection.size / union.size
}

/**
 * Calculate style similarity between real and generated tweets
 */
function calculateStyleSimilarity(
  realStats: TweetStats,
  generatedStats: TweetStats
): number {
  // Compare punctuation patterns
  const exclamationSimilarity =
    1 -
    Math.abs(
      realStats.punctuationPatterns.exclamation -
        generatedStats.punctuationPatterns.exclamation
    ) /
      Math.max(
        realStats.punctuationPatterns.exclamation,
        generatedStats.punctuationPatterns.exclamation || 1
      )

  const questionSimilarity =
    1 -
    Math.abs(
      realStats.punctuationPatterns.question -
        generatedStats.punctuationPatterns.question
    ) /
      Math.max(
        realStats.punctuationPatterns.question,
        generatedStats.punctuationPatterns.question || 1
      )

  // Compare emoji usage
  const emojiSimilarity =
    1 -
    Math.abs(realStats.emojiFrequency - generatedStats.emojiFrequency) /
      Math.max(realStats.emojiFrequency, generatedStats.emojiFrequency || 1)

  // Compare capitalization
  const capSimilarity =
    1 -
    Math.abs(
      realStats.capitalizationRatio - generatedStats.capitalizationRatio
    ) /
      Math.max(
        realStats.capitalizationRatio,
        generatedStats.capitalizationRatio || 1
      )

  return (
    exclamationSimilarity * 0.25 +
    questionSimilarity * 0.25 +
    emojiSimilarity * 0.25 +
    capSimilarity * 0.25
  )
}

/**
 * Identify discrepancies between real and generated tweets
 */
function identifyDiscrepancies(
  realStats: TweetStats,
  generatedStats: TweetStats
): Discrepancy[] {
  const discrepancies: Discrepancy[] = []

  // Check length discrepancy
  if (Math.abs(realStats.avgLength - generatedStats.avgLength) > 15) {
    discrepancies.push({
      aspect: "averageTweetLength",
      realValue: realStats.avgLength,
      generatedValue: generatedStats.avgLength,
      significance: 0.7,
      relatedCharacterFileFields: ["style", "postExamples"],
    })
  }

  // Check hashtag usage
  if (
    Math.abs(realStats.hashtagFrequency - generatedStats.hashtagFrequency) > 0.3
  ) {
    discrepancies.push({
      aspect: "hashtagUsage",
      realValue: realStats.hashtagFrequency,
      generatedValue: generatedStats.hashtagFrequency,
      significance: 0.6,
      relatedCharacterFileFields: ["style", "postExamples"],
    })
  }

  // Check emoji usage
  if (
    Math.abs(realStats.emojiFrequency - generatedStats.emojiFrequency) > 0.3
  ) {
    discrepancies.push({
      aspect: "emojiUsage",
      realValue: realStats.emojiFrequency,
      generatedValue: generatedStats.emojiFrequency,
      significance: 0.5,
      relatedCharacterFileFields: ["style"],
    })
  }

  // Check punctuation patterns
  if (
    Math.abs(
      realStats.punctuationPatterns.exclamation -
        generatedStats.punctuationPatterns.exclamation
    ) > 0.5
  ) {
    discrepancies.push({
      aspect: "exclamationUsage",
      realValue: realStats.punctuationPatterns.exclamation,
      generatedValue: generatedStats.punctuationPatterns.exclamation,
      significance: 0.4,
      relatedCharacterFileFields: ["style"],
    })
  }

  return discrepancies
}

/**
 * Generate LLM-based refinement suggestions for the character file
 */
export async function generateCharacterRefinementSuggestions(
  characterFile: TargetCharacterAttributes,
  similarityResult: SimilarityResult,
  realTweets: Tweet[],
  generatedTweets: Tweet[]
): Promise<RefinementSuggestion[]> {
  // Create a prompt for the LLM that includes:
  // 1. The character file structure
  // 2. Similarity analysis results
  // 3. Sample real tweets and generated tweets
  // 4. Request for specific suggestions to improve similarity

  const prompt = `
You are a specialized AI assistant tasked with improving the authenticity of generated Twitter content.

I'm providing you with:
1. A character file that defines how to generate tweets
2. Similarity analysis between real tweets and tweets generated using this character file
3. Sample real tweets and generated tweets

CHARACTER FILE:
${JSON.stringify(characterFile, null, 2)}

SIMILARITY ANALYSIS:
- Overall similarity score: ${similarityResult.overallScore.toFixed(2)}
- Cosine similarity: ${similarityResult.detailedScores.cosineSimilarity.toFixed(2)}
- Length similarity: ${similarityResult.detailedScores.lengthSimilarity.toFixed(2)}
- Style similarity: ${similarityResult.detailedScores.styleSimilarity.toFixed(2)}

DISCREPANCIES:
${similarityResult.analyses.discrepancies
  .map(
    (d) =>
      `- ${d.aspect}: Real=${d.realValue}, Generated=${d.generatedValue}, Significance=${d.significance}`
  )
  .join("\n")}

SAMPLE REAL TWEETS (10):
${realTweets
  .slice(0, 10)
  .map((tweet, i) => `${i + 1}. ${tweet}`)
  .join("\n")}

SAMPLE GENERATED TWEETS (10):
${generatedTweets
  .slice(0, 10)
  .map((tweet, i) => `${i + 1}. ${tweet}`)
  .join("\n")}

TASK:
Analyze the differences between real and generated tweets, then provide specific suggestions to modify the character file to make generated tweets more similar to real ones.

For each suggestion:
1. Specify which field in the character file should be modified
2. Explain the current issue
3. Provide the exact suggested change
4. Explain your reasoning
5. Assign priority (high/medium/low)

Return your response as a JSON array of suggestion objects with the following structure:
[
  {
    "field": "one of the character file fields",
    "currentValue": "brief description of current content",
    "suggestedChange": "specific change to make",
    "reasoning": "why this change will help",
    "priority": "high/medium/low"
  },
  ...
]

Focus on the most impactful changes first. Be precise and provide concrete examples where possible.
`

  try {
    const response = await together.chat.completions.create({
      model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
      messages: [
        {
          role: "system",
          content:
            "You are a specialized AI assistant that analyzes tweet patterns and suggests improvements to character files.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
      max_tokens: 2000,
    })

    if (!response.choices[0].message || !response.choices[0].message.content) {
      throw new Error("No response from LLM")
    }

    const content = response.choices[0].message.content

    // Extract JSON array from the response
    try {
      // Find JSON array in the response (handles cases where there might be text before/after the JSON)
      const jsonMatch = content.match(/\[\s*\{[\s\S]*\}\s*\]/)
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]) as RefinementSuggestion[]
      } else {
        // Fallback: attempt to parse the entire response as JSON
        return JSON.parse(content) as RefinementSuggestion[]
      }
    } catch (parseError) {
      console.error("Error parsing LLM response as JSON:", parseError)

      // Return a default suggestion if parsing fails
      return [
        {
          field: "system",
          currentValue: "Current system prompt",
          suggestedChange:
            "Add instructions to more closely match real tweet patterns",
          reasoning: "Unable to parse detailed suggestions from LLM response",
          priority: "high",
        },
      ]
    }
  } catch (error) {
    console.error("Error generating suggestions from LLM:", error)

    // Return fallback suggestions based on basic analysis
    return generateFallbackSuggestions(characterFile, similarityResult)
  }
}

/**
 * Generate fallback suggestions if LLM call fails
 */
function generateFallbackSuggestions(
  characterFile: TargetCharacterAttributes,
  similarityResult: SimilarityResult
): RefinementSuggestion[] {
  const suggestions: RefinementSuggestion[] = []
  const { discrepancies } = similarityResult.analyses

  // Generate basic suggestions based on discrepancies
  discrepancies.forEach((discrepancy) => {
    const { aspect, realValue, generatedValue, relatedCharacterFileFields } =
      discrepancy

    relatedCharacterFileFields.forEach((field) => {
      if (field === "style") {
        const direction = realValue > generatedValue ? "more" : "less"
        suggestions.push({
          field: "style",
          currentValue: "Current style settings",
          suggestedChange: `Add to style.post: "Uses ${direction} ${aspect}, averaging ${realValue.toFixed(2)} per tweet"`,
          reasoning: `Real tweets have ${realValue.toFixed(2)} ${aspect} while generated ones have ${generatedValue.toFixed(2)}`,
          priority: "medium",
        })
      }
    })
  })

  return suggestions
}

/**
 * Main function to assess and refine a character file
 */
export async function assessAndRefineCharacterFile(
  characterFile: TargetCharacterAttributes,
  realTweets: Tweet[],
  generatedTweets: Tweet[]
): Promise<{
  similarityResult: SimilarityResult
  suggestions: RefinementSuggestion[]
  refinedCharacterFile: TargetCharacterAttributes
}> {
  // Assess similarity between real and generated tweets
  const similarityResult = await assessTweetSimilarity(
    realTweets,
    generatedTweets
  )

  // Generate refinement suggestions
  const suggestions = await generateCharacterRefinementSuggestions(
    characterFile,
    similarityResult,
    realTweets,
    generatedTweets
  )

  const refinedCharacterFile = await applyRefinementsToCharacterFile(
    characterFile,
    suggestions
  )

  return {
    similarityResult,
    suggestions,
    refinedCharacterFile,
  }
}
