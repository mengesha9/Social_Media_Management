import { logger } from "../utils/logger"

export interface EmbeddingConfig {
  apiKey: string
  model: string
  maxRetries: number
  retryDelay: number
  batchSize: number
}

export interface EmbeddingRequest {
  text: string
  instruction?: string // For instruction-tuned models
}

export interface EmbeddingResponse {
  embedding: number[]
  tokens: number
  model: string
}

export class EmbeddingService {
  private config: EmbeddingConfig
  private rateLimitWindow: Map<string, number> = new Map()

  constructor(config?: Partial<EmbeddingConfig>) {
    this.config = {
      apiKey: process.env.TOGETHER_API_KEY || "",
      model: "intfloat/multilingual-e5-large-instruct",
      maxRetries: 3,
      retryDelay: 1000,
      batchSize: 20, // Together.AI batch limit
      ...config,
    }

    if (!this.config.apiKey) {
      throw new Error("TOGETHER_API_KEY environment variable is required")
    }
  }

  /**
   * Generate embeddings for a single text
   */
  async generateEmbedding(
    request: EmbeddingRequest
  ): Promise<EmbeddingResponse> {
    const embeddings = await this.generateEmbeddings([request])
    return embeddings[0]
  }

  /**
   * Generate embeddings for multiple texts (batch processing)
   */
  async generateEmbeddings(
    requests: EmbeddingRequest[]
  ): Promise<EmbeddingResponse[]> {
    if (requests.length === 0) {
      return []
    }

    // Process in batches to respect API limits
    const results: EmbeddingResponse[] = []
    for (let i = 0; i < requests.length; i += this.config.batchSize) {
      const batch = requests.slice(i, i + this.config.batchSize)
      const batchResults = await this.processBatch(batch)
      results.push(...batchResults)
    }

    return results
  }

  /**
   * Generate embedding for memory content with context
   */
  async generateMemoryEmbedding(
    content: string,
    context?: {
      type?: "post" | "interaction" | "knowledge" | "message" | "system"
      platform?: "twitter" | "linkedin" | "discord" | "slack"
      userContext?: string
    }
  ): Promise<EmbeddingResponse> {
    // Construct instruction for better embeddings
    let instruction = "Represent this social media content for semantic search:"

    if (context?.type) {
      instruction = `Represent this ${context.type} for semantic search:`
    }

    if (context?.platform) {
      instruction += ` This is from ${context.platform}.`
    }

    if (context?.userContext) {
      instruction += ` Context: ${context.userContext}`
    }

    // Preprocess content for better embeddings
    const processedContent = this.preprocessContent(content)

    return this.generateEmbedding({
      text: processedContent,
      instruction,
    })
  }

  /**
   * Calculate cosine similarity between two embeddings
   */
  static cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error("Embeddings must have the same length")
    }

    let dotProduct = 0
    let magnitudeA = 0
    let magnitudeB = 0

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i]
      magnitudeA += a[i] * a[i]
      magnitudeB += b[i] * b[i]
    }

    const magnitude = Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB)
    return magnitude === 0 ? 0 : dotProduct / magnitude
  }

  /**
   * Find most similar embeddings from a list
   */
  static findMostSimilar(
    queryEmbedding: number[],
    candidates: Array<{ embedding: number[]; id: string; metadata?: any }>
  ): Array<{ id: string; similarity: number; metadata?: any }> {
    return candidates
      .map((candidate) => ({
        id: candidate.id,
        similarity: EmbeddingService.cosineSimilarity(
          queryEmbedding,
          candidate.embedding
        ),
        metadata: candidate.metadata,
      }))
      .sort((a, b) => b.similarity - a.similarity)
  }

  private async processBatch(
    requests: EmbeddingRequest[]
  ): Promise<EmbeddingResponse[]> {
    let lastError: Error | null = null

    for (let attempt = 0; attempt < this.config.maxRetries; attempt++) {
      try {
        await this.checkRateLimit()

        // Format requests for Together.AI API
        const input = requests.map((req) => {
          // For instruction-tuned models, prepend instruction
          if (req.instruction) {
            return `Instruct: ${req.instruction}\nQuery: ${req.text}`
          }
          return req.text
        })

        const response = await fetch("https://api.together.xyz/v1/embeddings", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.config.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: this.config.model,
            input,
          }),
        })

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(
            `Together.AI API error: ${response.status} ${errorText}`
          )
        }

        const data = await response.json()

        // Validate response structure
        if (!data.data || !Array.isArray(data.data)) {
          throw new Error("Invalid response format from Together.AI API")
        }

        // Convert to our response format
        return data.data.map((item: any, index: number) => ({
          embedding: item.embedding,
          tokens: data.usage?.total_tokens || 0,
          model: this.config.model,
        }))
      } catch (error) {
        lastError = error as Error
        logger.warn(
          `Embedding generation attempt ${attempt + 1} failed:`,
          error
        )

        if (attempt < this.config.maxRetries - 1) {
          await this.sleep(this.config.retryDelay * Math.pow(2, attempt))
        }
      }
    }

    throw (
      lastError || new Error("Embedding generation failed after all retries")
    )
  }

  private async checkRateLimit(): Promise<void> {
    const now = Date.now()
    const windowStart = Math.floor(now / 60000) * 60000 // 1-minute window
    const windowKey = `${windowStart}`

    const currentCount = this.rateLimitWindow.get(windowKey) || 0

    // Together.AI has generous rate limits, but we'll be conservative
    if (currentCount >= 100) {
      // 100 requests per minute
      const waitTime = 60000 - (now - windowStart)
      logger.info(`Rate limit reached, waiting ${waitTime}ms`)
      await this.sleep(waitTime)
    }

    this.rateLimitWindow.set(windowKey, currentCount + 1)

    // Clean up old windows
    const cutoff = now - 60000
    for (const [key, _] of this.rateLimitWindow) {
      if (parseInt(key) < cutoff) {
        this.rateLimitWindow.delete(key)
      }
    }
  }

  private preprocessContent(content: string): string {
    // Clean up content for better embeddings
    return content
      .trim()
      .replace(/\s+/g, " ") // Normalize whitespace
      .replace(/https?:\/\/[^\s]+/g, "[URL]") // Replace URLs
      .replace(/@[\w]+/g, "[MENTION]") // Replace mentions
      .replace(/#[\w]+/g, "[HASHTAG]") // Replace hashtags (but keep the concept)
      .slice(0, 8000) // Truncate very long content
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  /**
   * Test the embedding service
   */
  async test(): Promise<boolean> {
    try {
      const result = await this.generateEmbedding({
        text: "This is a test message for embedding generation.",
        instruction: "Represent this test message for semantic search:",
      })

      return result.embedding.length === 1024 // Verify correct dimensions
    } catch (error) {
      logger.error("Embedding service test failed:", error)
      return false
    }
  }
}
