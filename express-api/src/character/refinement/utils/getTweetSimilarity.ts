import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets"

export type SimilarityResult = {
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

export type TweetStats = {
  avgLength: number
  hashtagFrequency: number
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

export default function getTweetSimilarity(
  realTweets: string[],
  cosineSimilarity: number,
  generatedTweets: string[]
) {
  // Calculate basic statistics for each tweet set
  const realStats = calculateTweetStats(realTweets)
  const generatedStats = calculateTweetStats(generatedTweets)

  // Calculate cosine similarity using embeddings from Together API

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
    exclamationSimilarity * 0.33 +
    questionSimilarity * 0.33 +
    capSimilarity * 0.33
  )
}

function calculateTweetStats(tweets: string[]) {
  const totalChars = tweets.reduce((sum, tweet) => sum + tweet.length, 0)

  // Count hashtags
  const hashtagCount = tweets.reduce(
    (count, tweet) => count + (tweet.match(/#\w+/g) || []).length,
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
    punctuationPatterns,
    capitalizationRatio:
      alphabeticChars > 0 ? uppercaseChars / alphabeticChars : 0,
  }
}

function identifyDiscrepancies(
  realStats: TweetStats,
  generatedStats: TweetStats
) {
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
