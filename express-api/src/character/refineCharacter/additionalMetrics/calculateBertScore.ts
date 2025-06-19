import CHARACTER_BUILD_CONFIG, {
  RefinementConfig,
} from "../../../data/CONFIG-character-build"
import {
  initializeBertTokenizer,
  tokenizeBatch,
} from "../../bert/bertTokenizer"
import calculateCosineSimilarity from "../../utils/calculateCosineSimilarity"
import getTextEmbeddings from "../../utils/getTextEmbeddings"
import simpleTokenize from "../../utils/simpleTokenize"

export default async function calculateBERTScore(
  generatedPosts: string[],
  realPosts: string[],
  embeddingCache: Map<string, number[]> = new Map(),
  config: RefinementConfig = CHARACTER_BUILD_CONFIG.REFINEMENT_CONFIG
) {
  try {
    console.log("📊 Calculating BERT score...")

    // Ensure BERT tokenizer is initialized
    try {
      await initializeBertTokenizer()
    } catch (error) {
      console.warn(
        "⚠️ BERT tokenizer initialization failed, falling back to simple tokenization:",
        error
      )
      // Fall back to simple tokenization if BERT tokenizer fails
      return await calculateBERTScoreWithSimpleTokenization(
        generatedPosts,
        realPosts,
        embeddingCache,
        config
      )
    }

    // Limit to reasonable sample sizes for performance
    const genSample = generatedPosts.slice(0, config.maxGeneratedPostsForBERT)
    const realSample = realPosts.slice(0, config.maxRealPostsForBERT)

    // Use proper BERT tokenization
    const genTokens = await tokenizeBatch(genSample)
    const realTokens = await tokenizeBatch(realSample)

    // Get unique tokens for embedding
    const allTokens = [...new Set([...genTokens.flat(), ...realTokens.flat()])]

    if (allTokens.length === 0) {
      return { precision: 0, recall: 0, f1: 0 }
    }

    console.log(
      `📊 BERT tokenization complete: ${allTokens.length} unique tokens`
    )

    // Get token embeddings in batches to avoid API limits
    const batchSize = 100
    const tokenEmbeddingMap = new Map<string, number[]>()

    for (let i = 0; i < allTokens.length; i += batchSize) {
      const batch = allTokens.slice(i, i + batchSize)
      const batchEmbeddings = await getTextEmbeddings(
        batch,
        config,
        embeddingCache
      )

      batch.forEach((token, idx) => {
        tokenEmbeddingMap.set(token, batchEmbeddings[idx])
      })
    }

    let totalPrecision = 0
    let totalRecall = 0
    let comparisons = 0

    // Calculate BERT score for each generated post against all real posts
    for (let i = 0; i < genTokens.length; i++) {
      const genToks = genTokens[i]
      if (genToks.length === 0) continue

      let bestPrecision = 0
      let bestRecall = 0

      // Find best match among real posts
      for (let j = 0; j < realTokens.length; j++) {
        const realToks = realTokens[j]
        if (realToks.length === 0) continue

        // Calculate precision: for each generated token, find max similarity with real tokens
        let precisionSum = 0
        for (const genTok of genToks) {
          const genEmb = tokenEmbeddingMap.get(genTok)
          if (!genEmb) continue

          let maxSim = 0
          for (const realTok of realToks) {
            const realEmb = tokenEmbeddingMap.get(realTok)
            if (!realEmb) continue

            const sim = calculateCosineSimilarity(genEmb, realEmb)
            maxSim = Math.max(maxSim, sim)
          }
          precisionSum += maxSim
        }
        const precision = precisionSum / genToks.length

        // Calculate recall: for each real token, find max similarity with generated tokens
        let recallSum = 0
        for (const realTok of realToks) {
          const realEmb = tokenEmbeddingMap.get(realTok)
          if (!realEmb) continue

          let maxSim = 0
          for (const genTok of genToks) {
            const genEmb = tokenEmbeddingMap.get(genTok)
            if (!genEmb) continue

            const sim = calculateCosineSimilarity(genEmb, realEmb)
            maxSim = Math.max(maxSim, sim)
          }
          recallSum += maxSim
        }
        const recall = recallSum / realToks.length

        // Keep track of best scores for this generated post
        if (precision > bestPrecision) bestPrecision = precision
        if (recall > bestRecall) bestRecall = recall
      }

      totalPrecision += bestPrecision
      totalRecall += bestRecall
      comparisons++
    }

    const avgPrecision = comparisons > 0 ? totalPrecision / comparisons : 0
    const avgRecall = comparisons > 0 ? totalRecall / comparisons : 0
    const f1 =
      avgPrecision + avgRecall > 0
        ? (2 * avgPrecision * avgRecall) / (avgPrecision + avgRecall)
        : 0

    console.log(
      `📊 BERT Score - P: ${avgPrecision.toFixed(3)}, R: ${avgRecall.toFixed(3)}, F1: ${f1.toFixed(3)}`
    )

    return {
      precision: avgPrecision,
      recall: avgRecall,
      f1: f1,
    }
  } catch (error) {
    console.error("Error calculating BERT score:", error)
    return { precision: 0, recall: 0, f1: 0 }
  }
}

async function calculateBERTScoreWithSimpleTokenization(
  generatedPosts: string[],
  realPosts: string[],
  embeddingCache: Map<string, number[]> = new Map(),
  config: RefinementConfig = CHARACTER_BUILD_CONFIG.REFINEMENT_CONFIG
): Promise<{ precision: number; recall: number; f1: number }> {
  try {
    console.log("📊 Using fallback simple tokenization for BERT score...")

    // Limit to reasonable sample sizes for performance
    const genSample = generatedPosts.slice(0, 8)
    const realSample = realPosts.slice(0, 15)

    // Use simple tokenization as fallback
    const genTokens = genSample.map((text) => simpleTokenize(text))
    const realTokens = realSample.map((text) => simpleTokenize(text))

    // Get unique tokens for embedding
    const allTokens = [...new Set([...genTokens.flat(), ...realTokens.flat()])]

    if (allTokens.length === 0) {
      return { precision: 0, recall: 0, f1: 0 }
    }

    // Get token embeddings
    const tokenEmbeddings = await getTextEmbeddings(
      allTokens,
      config,
      embeddingCache
    )
    const tokenEmbeddingMap = new Map<string, number[]>()
    allTokens.forEach((token, idx) => {
      tokenEmbeddingMap.set(token, tokenEmbeddings[idx])
    })

    let totalPrecision = 0
    let totalRecall = 0
    let comparisons = 0

    // Calculate BERT score for each generated post against all real posts
    for (let i = 0; i < genTokens.length; i++) {
      const genToks = genTokens[i]
      if (genToks.length === 0) continue

      let bestPrecision = 0
      let bestRecall = 0

      // Find best match among real posts
      for (let j = 0; j < realTokens.length; j++) {
        const realToks = realTokens[j]
        if (realToks.length === 0) continue

        // Calculate precision: for each generated token, find max similarity with real tokens
        let precisionSum = 0
        for (const genTok of genToks) {
          const genEmb = tokenEmbeddingMap.get(genTok)
          if (!genEmb) continue

          let maxSim = 0
          for (const realTok of realToks) {
            const realEmb = tokenEmbeddingMap.get(realTok)
            if (!realEmb) continue

            const sim = calculateCosineSimilarity(genEmb, realEmb)
            maxSim = Math.max(maxSim, sim)
          }
          precisionSum += maxSim
        }
        const precision = precisionSum / genToks.length

        // Calculate recall: for each real token, find max similarity with generated tokens
        let recallSum = 0
        for (const realTok of realToks) {
          const realEmb = tokenEmbeddingMap.get(realTok)
          if (!realEmb) continue

          let maxSim = 0
          for (const genTok of genToks) {
            const genEmb = tokenEmbeddingMap.get(genTok)
            if (!genEmb) continue

            const sim = calculateCosineSimilarity(genEmb, realEmb)
            maxSim = Math.max(maxSim, sim)
          }
          recallSum += maxSim
        }
        const recall = recallSum / realToks.length

        // Keep track of best scores for this generated post
        if (precision > bestPrecision) bestPrecision = precision
        if (recall > bestRecall) bestRecall = recall
      }

      totalPrecision += bestPrecision
      totalRecall += bestRecall
      comparisons++
    }

    const avgPrecision = comparisons > 0 ? totalPrecision / comparisons : 0
    const avgRecall = comparisons > 0 ? totalRecall / comparisons : 0
    const f1 =
      avgPrecision + avgRecall > 0
        ? (2 * avgPrecision * avgRecall) / (avgPrecision + avgRecall)
        : 0

    console.log(
      `📊 Fallback BERT Score - P: ${avgPrecision.toFixed(3)}, R: ${avgRecall.toFixed(3)}, F1: ${f1.toFixed(3)}`
    )

    return {
      precision: avgPrecision,
      recall: avgRecall,
      f1: f1,
    }
  } catch (error) {
    console.error("Error in fallback BERT score calculation:", error)
    return { precision: 0, recall: 0, f1: 0 }
  }
}
