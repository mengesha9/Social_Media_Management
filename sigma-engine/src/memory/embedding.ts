import logger from "@squib/logger"
import Together from "together-ai"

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
  async generateEmbedding(request: EmbeddingRequest): Promise<EmbeddingResponse> {
    const embeddings = await this.generateEmbeddings([request])
    return embeddings[0]
  }

  /**
   * Generate embeddings for multiple texts (batch processing)
   */
  async generateEmbeddings(requests: EmbeddingRequest[]): Promise<EmbeddingResponse[]> {
    if (requests.length === 0) {
      return []
    }

    // Process in batches to respect API limits
    const results: EmbeddingResponse[] = []
    for (let i = 0; i < requests.length; i += this.config.batchSize) {
      const batch = requests.slice(i, i + this.config.batchSize)
      const batchResults = await this.processBatch(batch)
      
      // Handle case where chunking might have created more embeddings than requests
      if (batchResults.length === batch.length) {
        results.push(...batchResults)
      } else {
        // Chunking occurred - need to map back to original requests
        let resultIndex = 0
        for (const request of batch) {
          const chunks = this.intelligentChunk(request.text)
          if (chunks.length === 1) {
            // Single chunk - direct mapping
            results.push(batchResults[resultIndex])
            resultIndex++
          } else {
            // Multiple chunks - combine embeddings using average
            const chunkEmbeddings = batchResults.slice(resultIndex, resultIndex + chunks.length)
            const combinedEmbedding = this.combineEmbeddings(chunkEmbeddings.map(e => e.embedding))
            results.push({ embedding: combinedEmbedding })
            resultIndex += chunks.length
          }
        }
      }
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
    },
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
    candidates: Array<{ embedding: number[]; id: string; metadata?: any }>,
  ): Array<{ id: string; similarity: number; metadata?: any }> {
    return candidates
      .map((candidate) => ({
        id: candidate.id,
        similarity: EmbeddingService.cosineSimilarity(queryEmbedding, candidate.embedding),
        metadata: candidate.metadata,
      }))
      .sort((a, b) => b.similarity - a.similarity)
  }

  private async processBatch(requests: EmbeddingRequest[]): Promise<EmbeddingResponse[]> {
    let lastError: Error | null = null

    for (let attempt = 0; attempt < this.config.maxRetries; attempt++) {
      try {
        await this.checkRateLimit()

        // Format requests for Together.AI API with intelligent chunking
        const input = requests.map((req) => {
          let formattedInput: string
          
          // For instruction-tuned models (like multilingual-e5-large-instruct), always use instruction format
          if (req.instruction) {
            formattedInput = `Instruct: ${req.instruction}\nQuery: ${req.text}`
          } else {
            // Default instruction for the multilingual-e5-large-instruct model
            formattedInput = `Instruct: Represent this social media content for semantic search\nQuery: ${req.text}`
          }
          
          // The multilingual-e5-large-instruct model has a strict 512 token limit
          // Rough estimate: 1 token ≈ 4 characters for safety
          const maxChars = 512 * 3 // Conservative estimate to stay under 512 tokens
          
          if (formattedInput.length > maxChars) {
            // Truncate the query part while keeping the instruction
            const instructPart = formattedInput.split('\nQuery: ')[0] + '\nQuery: '
            const remainingChars = maxChars - instructPart.length
            const truncatedQuery = req.text.substring(0, Math.max(0, remainingChars - 50)) + '...' // Leave some buffer
            formattedInput = instructPart + truncatedQuery
            
            logger.debug(`[EmbeddingService] Truncated input from ${req.text.length} to ${formattedInput.length} chars to stay under 512 token limit`)
          }
          
          // Log final input length for debugging
          logger.debug(`[EmbeddingService] Final input length: ${formattedInput.length} chars (est. ${Math.ceil(formattedInput.length / 3)} tokens)`)
          
          return formattedInput
        })

        const together = new Together({
          apiKey: process.env.TOGETHER_API_KEY!,
        })

        const response = await together.embeddings.create({
          model: "intfloat/multilingual-e5-large-instruct",
          input: input,
        })

        const data = response.data

        // Validate response structure
        if (!data || !Array.isArray(data)) {
          throw new Error("Invalid response format from Together.AI API")
        }

        // Convert to our response format
        return data.map((item: any) => ({
          embedding: item.embedding,
        }))
      } catch (error) {
        lastError = error as Error
        logger.warn(`Embedding generation attempt ${attempt + 1} failed:`, error)

        if (attempt < this.config.maxRetries - 1) {
          await this.sleep(this.config.retryDelay * Math.pow(2, attempt))
        }
      }
    }

    throw lastError || new Error("Embedding generation failed after all retries")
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
    const processed = content
      .trim()
      .replace(/\s+/g, " ") // Normalize whitespace
      .replace(/https?:\/\/[^\s]+/g, "[URL]") // Replace URLs
      .replace(/@[\w]+/g, "[MENTION]") // Replace mentions
      .replace(/#[\w]+/g, "[HASHTAG]") // Replace hashtags (but keep the concept)
    
    // For togethercomputer/m2-bert-80M-32k-retrieval: High token limit (32k)
    // Conservative estimate: ~8000 characters max for safety  
    return processed.slice(0, 8000)
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  /**
   * Intelligently chunk text to fit within token limits while preserving meaning
   */
  private intelligentChunk(text: string): string[] {
    // Conservative char limit for m2-bert-80M-32k-retrieval (32k tokens * 4 chars/token)
    const maxChars = 8000
    
    if (text.length <= maxChars) {
      return [text]
    }

    // Try to split on natural boundaries
    const chunks: string[] = []
    let remaining = text
    
    while (remaining.length > maxChars) {
      let cutPoint = maxChars
      
      // Try to find a good breaking point within the last 500 chars
      const searchStart = Math.max(0, maxChars - 500)
      const searchEnd = Math.min(remaining.length, maxChars)
      const searchText = remaining.substring(searchStart, searchEnd)
      
      // Look for natural break points (in order of preference)
      const breakPoints = [
        searchText.lastIndexOf('\n\n'), // Double newline (paragraph)
        searchText.lastIndexOf('\n'),   // Single newline
        searchText.lastIndexOf('. '),   // Sentence end
        searchText.lastIndexOf('! '),   // Exclamation
        searchText.lastIndexOf('? '),   // Question
        searchText.lastIndexOf(', '),   // Comma
        searchText.lastIndexOf(' ')     // Space
      ]
      
      for (const breakPoint of breakPoints) {
        if (breakPoint > 0) {
          cutPoint = searchStart + breakPoint + (breakPoint === searchText.lastIndexOf(' ') ? 1 : 2)
          break
        }
      }
      
      // Extract chunk and add overlap context if not at natural boundary
      let chunk = remaining.substring(0, cutPoint).trim()
      
      // Add a bit of context from the next chunk if we cut mid-sentence
      if (cutPoint < remaining.length && !chunk.match(/[.!?]\s*$/)) {
        const nextWords = remaining.substring(cutPoint).split(' ').slice(0, 10).join(' ')
        if (nextWords.length < 100) { // Only add if it's not too long
          chunk += '...' + nextWords
        }
      }
      
      chunks.push(chunk)
      remaining = remaining.substring(cutPoint).trim()
    }
    
    // Add the final chunk if there's remaining content
    if (remaining.length > 0) {
      chunks.push(remaining)
    }
    
    logger.debug(`[EmbeddingService] Chunked ${text.length} chars into ${chunks.length} pieces`)
    return chunks
  }

  /**
   * Process a chunk of inputs with the Together AI API
   */
  private async processChunk(input: string[]): Promise<EmbeddingResponse[]> {
    const together = new Together({
      apiKey: process.env.TOGETHER_API_KEY!,
    })

    const response = await together.embeddings.create({
      model: this.config.model,
      input: input,
    })

    const data = response.data

    // Validate response structure
    if (!data || !Array.isArray(data)) {
      throw new Error("Invalid response format from Together.AI API")
    }

    // Convert to our response format
    return data.map((item: any) => ({
      embedding: item.embedding,
    }))
  }

  /**
   * Combine multiple embeddings into a single embedding using weighted average
   * Gives more weight to earlier chunks which typically contain more important context
   */
  private combineEmbeddings(embeddings: number[][]): number[] {
    if (embeddings.length === 0) {
      throw new Error("Cannot combine empty embeddings array")
    }
    
    if (embeddings.length === 1) {
      return embeddings[0]
    }

    const dimension = embeddings[0].length
    const combined = new Array(dimension).fill(0)
    
    // Use weighted average with decay for later chunks
    let totalWeight = 0
    embeddings.forEach((embedding, index) => {
      const weight = Math.pow(0.8, index) // Each subsequent chunk gets 80% of previous weight
      totalWeight += weight
      
      for (let i = 0; i < dimension; i++) {
        combined[i] += embedding[i] * weight
      }
    })
    
    // Normalize by total weight
    for (let i = 0; i < dimension; i++) {
      combined[i] /= totalWeight
    }
    
    logger.debug(`[EmbeddingService] Combined ${embeddings.length} embeddings with weighted average`)
    return combined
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
