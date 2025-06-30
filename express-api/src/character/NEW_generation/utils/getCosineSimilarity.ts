import { Together } from "together-ai"

const togetherKey = process.env.TOGETHER_API_KEY
if (!togetherKey) {
  throw new Error("TOGETHER_API_KEY is not set")
}

export default async function getCosineSimilarity(
  generatedPosts: string[],
  realPosts: string[]
): Promise<number> {
  try {
    if (generatedPosts.length === 0 || realPosts.length === 0) {
      return 0
    }

    const client = new Together({
      apiKey: togetherKey,
    })

    // Get embeddings for all posts (generated + real) in one API call for efficiency
    const allPosts = [...generatedPosts, ...realPosts]
    const response = await client.embeddings.create({
      //   model: "sentence-transformers/all-MiniLM-L6-v2",
      model: "togethercomputer/m2-bert-80M-32k-retrieval",
      input: allPosts,
    })

    const embeddings = response.data.map((item) => item.embedding)

    // Split embeddings back into generated and real
    const generatedEmbeddings = embeddings.slice(0, generatedPosts.length)
    const realEmbeddings = embeddings.slice(generatedPosts.length)

    // For each generated post, find the best match among real posts
    let totalSimilarity = 0
    let validComparisons = 0

    for (const genEmbedding of generatedEmbeddings) {
      let bestSimilarity = -1

      for (const realEmbedding of realEmbeddings) {
        const similarity = calculateCosineSimilarity(
          genEmbedding,
          realEmbedding
        )
        if (similarity > bestSimilarity) {
          bestSimilarity = similarity
        }
      }

      if (bestSimilarity >= 0) {
        totalSimilarity += bestSimilarity
        validComparisons++
      }
    }

    // Return average of best matches
    return validComparisons > 0 ? totalSimilarity / validComparisons : 0
  } catch (error) {
    console.error("[Cosine Similarity] Error:", error)
    return 0
  }
}

function calculateCosineSimilarity(
  embedding1: number[],
  embedding2: number[]
): number {
  if (embedding1.length !== embedding2.length) {
    return 0
  }

  const dotProduct = embedding1.reduce(
    (sum, val, i) => sum + val * embedding2[i],
    0
  )
  const magnitude1 = Math.sqrt(
    embedding1.reduce((sum, val) => sum + val * val, 0)
  )
  const magnitude2 = Math.sqrt(
    embedding2.reduce((sum, val) => sum + val * val, 0)
  )

  if (magnitude1 === 0 || magnitude2 === 0) return 0
  return dotProduct / (magnitude1 * magnitude2)
}
