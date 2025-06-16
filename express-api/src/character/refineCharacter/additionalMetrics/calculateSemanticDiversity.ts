import CHARACTER_BUILD_CONFIG, {
  RefinementConfig,
} from "../../../data/CONFIG-character-build"
import calculateCosineSimilarity from "../../utils/calculateCosineSimilarity"
import getTextEmbeddings from "../../utils/getTextEmbeddings"
import simpleTokenize from "../../utils/simpleTokenize"

export default async function calculateSemanticDiversity(
  generatedPosts: string[],
  realPosts: string[],
  embeddingCache: Map<string, number[]> = new Map(),
  config: RefinementConfig = CHARACTER_BUILD_CONFIG.REFINEMENT_CONFIG
) {
  try {
    console.log("📊 Calculating semantic diversity metrics...")

    if (!config.enableSemanticDiversity) {
      return {
        topicDiversity: 0,
        vocabularyRichness: 0,
        sentimentDistribution: 0,
      }
    }

    // Topic Diversity: Compare topic distribution using embeddings
    const topicDiversity = await calculateTopicDiversity(
      generatedPosts,
      realPosts,
      embeddingCache,
      config
    )

    // Vocabulary Richness: Compare lexical diversity
    const vocabularyRichness = calculateVocabularyRichness(
      generatedPosts,
      realPosts
    )

    // Sentiment Distribution: Compare emotional tone patterns
    const sentimentDistribution = await calculateSentimentDistribution(
      generatedPosts,
      realPosts,
      config
    )

    console.log(
      `📊 Diversity - Topic: ${topicDiversity.toFixed(3)}, Vocab: ${vocabularyRichness.toFixed(3)}, Sentiment: ${sentimentDistribution.toFixed(3)}`
    )

    return {
      topicDiversity,
      vocabularyRichness,
      sentimentDistribution,
    }
  } catch (error) {
    console.error("Error calculating semantic diversity:", error)
    return {
      topicDiversity: 0,
      vocabularyRichness: 0,
      sentimentDistribution: 0,
    }
  }
}

// Calculate topic diversity using clustering of embeddings
async function calculateTopicDiversity(
  generatedPosts: string[],
  realPosts: string[],
  embeddingCache: Map<string, number[]> = new Map(),
  config: RefinementConfig
): Promise<number> {
  try {
    // Get embeddings for both sets
    const genEmbeddings = await getTextEmbeddings(
      generatedPosts.slice(0, config.maxGeneratedPostsForCosine),
      config,
      embeddingCache
    )
    const realEmbeddings = await getTextEmbeddings(
      realPosts.slice(0, config.maxRealPostsForCosine),
      config,
      embeddingCache
    )

    // Simple topic diversity: measure spread of embeddings using average pairwise distances
    const genSpread = calculateEmbeddingSpread(genEmbeddings)
    const realSpread = calculateEmbeddingSpread(realEmbeddings)

    // Compare spreads - closer to 1 means similar diversity
    const diversityRatio =
      Math.min(genSpread, realSpread) / Math.max(genSpread, realSpread)
    return diversityRatio
  } catch (error) {
    console.error("Error calculating topic diversity:", error)
    return 0
  }
}

// Calculate average pairwise cosine distance in embedding space
function calculateEmbeddingSpread(embeddings: number[][]): number {
  if (embeddings.length < 2) return 0

  let totalDistance = 0
  let comparisons = 0

  for (let i = 0; i < embeddings.length; i++) {
    for (let j = i + 1; j < embeddings.length; j++) {
      const similarity = calculateCosineSimilarity(embeddings[i], embeddings[j])
      const distance = 1 - similarity // Convert similarity to distance
      totalDistance += distance
      comparisons++
    }
  }

  return comparisons > 0 ? totalDistance / comparisons : 0
}

// Calculate vocabulary richness (lexical diversity)
function calculateVocabularyRichness(
  generatedPosts: string[],
  realPosts: string[]
): number {
  try {
    // Tokenize and get unique words
    const genTokens = generatedPosts.flatMap((post) => simpleTokenize(post))
    const realTokens = realPosts.flatMap((post) => simpleTokenize(post))

    const genUniqueWords = new Set(genTokens)
    const realUniqueWords = new Set(realTokens)

    // Calculate Type-Token Ratio (TTR) for both
    const genTTR = genUniqueWords.size / genTokens.length
    const realTTR = realUniqueWords.size / realTokens.length

    // Compare TTRs - closer to 1 means similar richness
    const richnessRatio = Math.min(genTTR, realTTR) / Math.max(genTTR, realTTR)

    // Also consider vocabulary overlap
    const intersection = new Set(
      [...genUniqueWords].filter((word) => realUniqueWords.has(word))
    )
    const union = new Set([...genUniqueWords, ...realUniqueWords])
    const jaccardSimilarity = intersection.size / union.size

    // Combine TTR similarity and vocabulary overlap
    return (richnessRatio + jaccardSimilarity) / 2
  } catch (error) {
    console.error("Error calculating vocabulary richness:", error)
    return 0
  }
}

// Calculate sentiment distribution similarity
async function calculateSentimentDistribution(
  generatedPosts: string[],
  realPosts: string[],
  config: RefinementConfig
): Promise<number> {
  try {
    // Simple sentiment analysis using word-based approach
    const genSentiments = generatedPosts.map((post) => analyzeSentiment(post))
    const realSentiments = realPosts.map((post) => analyzeSentiment(post))

    // Calculate sentiment distribution
    const genDist = calculateSentimentDistribution_Helper(genSentiments)
    const realDist = calculateSentimentDistribution_Helper(realSentiments)

    // Compare distributions using KL divergence (simplified)
    const similarity = 1 - calculateDistributionDistance(genDist, realDist)
    return Math.max(0, similarity)
  } catch (error) {
    console.error("Error calculating sentiment distribution:", error)
    return 0
  }
}

function analyzeSentiment(text: string): number {
  const positiveWords = [
    "good",
    "great",
    "awesome",
    "amazing",
    "excellent",
    "love",
    "best",
    "perfect",
    "wonderful",
    "fantastic",
  ]
  const negativeWords = [
    "bad",
    "terrible",
    "awful",
    "hate",
    "worst",
    "horrible",
    "disgusting",
    "pathetic",
    "useless",
    "stupid",
  ]

  const words = simpleTokenize(text.toLowerCase())
  let score = 0

  for (const word of words) {
    if (positiveWords.includes(word)) score += 1
    if (negativeWords.includes(word)) score -= 1
  }

  // Normalize to -1 to 1 range
  return Math.max(-1, Math.min(1, score / Math.max(1, words.length / 10)))
}

function calculateSentimentDistribution_Helper(sentiments: number[]): {
  negative: number
  neutral: number
  positive: number
} {
  const total = sentiments.length
  if (total === 0) return { negative: 0, neutral: 1, positive: 0 }

  const negative = sentiments.filter((s) => s < -0.1).length / total
  const positive = sentiments.filter((s) => s > 0.1).length / total
  const neutral = 1 - negative - positive

  return { negative, neutral, positive }
}

// Calculate distance between two probability distributions
function calculateDistributionDistance(
  dist1: { negative: number; neutral: number; positive: number },
  dist2: { negative: number; neutral: number; positive: number }
): number {
  // Simple L1 distance
  return (
    (Math.abs(dist1.negative - dist2.negative) +
      Math.abs(dist1.neutral - dist2.neutral) +
      Math.abs(dist1.positive - dist2.positive)) /
    2
  )
}
