// these arent used in training, they are just for our own tracking and evaluation

import CHARACTER_BUILD_CONFIG, {
  RefinementConfig,
} from "../../../data/CONFIG-character-build"
import calculateBERTScore from "./calculateBertScore"
import calculateCosineSimilarityMetric from "./calculateCosineSimilarityMetric"
import calculateSemanticDiversity from "./calculateSemanticDiversity"

export default async function calculateAdditionalMetrics(
  generatedPosts: string[],
  realPosts: string[],
  embeddingCache: Map<string, number[]> = new Map(),
  config: RefinementConfig = CHARACTER_BUILD_CONFIG.REFINEMENT_CONFIG
) {
  // calculate in parallel
  const [bertScore, cosineSimilarity, semanticDiversity] = await Promise.all([
    calculateBERTScore(generatedPosts, realPosts, embeddingCache, config),
    calculateCosineSimilarityMetric(
      generatedPosts,
      realPosts,
      embeddingCache,
      config
    ),
    calculateSemanticDiversity(
      generatedPosts,
      realPosts,
      embeddingCache,
      config
    ),
  ])

  return {
    bertScore,
    cosineSimilarity,
    semanticDiversity,
  }
}
