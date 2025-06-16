import CHARACTER_BUILD_CONFIG, {
  RefinementConfig,
} from "../../../data/CONFIG-character-build"
import calculateCosineSimilarity from "../../utils/calculateCosineSimilarity"
import getTextEmbeddings from "../../utils/getTextEmbeddings"

export default async function calculateCosineSimilarityMetric(
  generatedPosts: string[],
  realPosts: string[],
  embeddingCache: Map<string, number[]> = new Map(),
  config: RefinementConfig = CHARACTER_BUILD_CONFIG.REFINEMENT_CONFIG
): Promise<number> {
  try {
    console.log("📊 Calculating cosine similarity...")

    // Limit to reasonable sample sizes for performance
    const genSample = generatedPosts.slice(0, config.maxGeneratedPostsForCosine)
    const realSample = realPosts.slice(0, config.maxRealPostsForCosine)

    // Get embeddings for all texts
    const allTexts = [...genSample, ...realSample]
    const embeddings = await getTextEmbeddings(allTexts, config, embeddingCache)

    const genEmbeddings = embeddings.slice(0, genSample.length)
    const realEmbeddings = embeddings.slice(genSample.length)

    // Calculate similarity between each generated post and all real posts
    let totalSimilarity = 0
    let comparisons = 0

    for (const genEmb of genEmbeddings) {
      let maxSimilarity = 0
      for (const realEmb of realEmbeddings) {
        const similarity = calculateCosineSimilarity(genEmb, realEmb)
        maxSimilarity = Math.max(maxSimilarity, similarity)
      }
      totalSimilarity += maxSimilarity
      comparisons++
    }

    const avgSimilarity = comparisons > 0 ? totalSimilarity / comparisons : 0
    console.log(`📊 Cosine similarity: ${avgSimilarity.toFixed(3)}`)
    return avgSimilarity
  } catch (error) {
    console.error("Error calculating cosine similarity:", error)
    return 0
  }
}
