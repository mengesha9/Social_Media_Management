import { Together } from "together-ai"
import CHARACTER_BUILD_CONFIG, {
  RefinementConfig,
} from "../../data/CONFIG-character-build"
import logger from "@squib/logger"

const togetherKey = process.env.TOGETHER_API_KEY
if (!togetherKey) {
  throw new Error("TOGETHER_API_KEY is not set")
}
const client = new Together({
  apiKey: togetherKey,
})

export default async function getTextEmbeddings(
  texts: string[],
  config: RefinementConfig = CHARACTER_BUILD_CONFIG.REFINEMENT_CONFIG,
  embeddingCache: Map<string, number[]> = new Map()
): Promise<number[][]> {
  try {
    // Check cache first
    const uncachedTexts: string[] = []
    const cachedEmbeddings = new Map<string, number[]>()

    for (const text of texts) {
      const cacheKey = `embedding:${text}`
      if (embeddingCache.has(cacheKey)) {
        cachedEmbeddings.set(text, embeddingCache.get(cacheKey)!)
      } else {
        uncachedTexts.push(text)
      }
    }

    // Get embeddings for uncached texts in batches
    const newEmbeddings: number[][] = []
    if (uncachedTexts.length > 0) {
      const batchSize = config.embeddingBatchSize

      for (let i = 0; i < uncachedTexts.length; i += batchSize) {
        const batch = uncachedTexts.slice(i, i + batchSize)
        logger.info(
          `📊 Fetching embeddings for batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(uncachedTexts.length / batchSize)} (${batch.length} texts)`
        )

        const response = await client.embeddings.create({
          model: config.useSentenceTransformers
            ? "sentence-transformers/all-MiniLM-L6-v2"
            : "togethercomputer/m2-bert-80M-32k-retrieval",
          input: batch,
        })

        // Cache the new embeddings
        batch.forEach((text, idx) => {
          const embedding = response.data[idx].embedding
          const cacheKey = `embedding:${text}`
          embeddingCache.set(cacheKey, embedding)
          newEmbeddings.push(embedding)
        })
      }
    }

    // Return embeddings in the original order
    return texts.map(
      (text) =>
        cachedEmbeddings.get(text) || embeddingCache.get(`embedding:${text}`)!
    )
  } catch (error) {
    logger.error("Failed to get embeddings:", error)
    throw error
  }
}
