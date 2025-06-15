import { Tweet } from "rettiwt-api"
import { CharacterFile } from "./NEW_createCharacterFile"
import generatePosts from "./NEW_generatePosts"
import Together from "together-ai"
import {
  tokenizeText,
  tokenizeBatch,
  initializeBertTokenizer,
} from "../../character/refinement/newLoop/tokenizer/bertTokenizer"

// Training Configuration
interface TrainingConfig {
  // Sample sizes for performance
  maxGeneratedPostsForEvaluation: number
  maxRealPostsForEvaluation: number
  maxGeneratedPostsForBERT: number
  maxRealPostsForBERT: number
  maxGeneratedPostsForCosine: number
  maxRealPostsForCosine: number

  // API and performance limits
  embeddingBatchSize: number
  maxTokensForEmbedding: number
  parallelMetricCalculation: boolean

  // Training parameters
  defaultMaxIterations: number
  earlyStoppingScore: number
  iterationDelay: number
  maxImprovementRetries: number
  testImprovementsBeforeApplying: boolean // Whether to test improvements before applying them
  improvementTestPostCount: number // Number of posts to generate for testing improvements

  // Diversity metrics
  enableSemanticDiversity: boolean
  diversityTopicThreshold: number
  diversityVocabularyThreshold: number

  // Character file validation
  enableRedundancyDetection: boolean
  redundancySimilarityThreshold: number
  minCharacterFileCompleteness: {
    bio: number
    lore: number
    knowledge: number
    postExamples: number
    topics: number
    adjectives: number
    styleAll: number
    stylePost: number
  }

  // BERT Score configuration
  useSentenceTransformers: boolean
  bertWeightImportantTokens: boolean
  importantTokenTypes: string[]
}

const DEFAULT_CONFIG: TrainingConfig = {
  // Sample sizes
  maxGeneratedPostsForEvaluation: 8,
  maxRealPostsForEvaluation: 50,
  maxGeneratedPostsForBERT: 8,
  maxRealPostsForBERT: 15,
  maxGeneratedPostsForCosine: 10,
  maxRealPostsForCosine: 20,

  // API limits
  embeddingBatchSize: 100,
  maxTokensForEmbedding: 1000,
  parallelMetricCalculation: true,

  // Training
  defaultMaxIterations: 3,
  earlyStoppingScore: 9,
  iterationDelay: 2000,
  maxImprovementRetries: 2,
  testImprovementsBeforeApplying: true, // Test improvements before applying them
  improvementTestPostCount: 5, // Number of posts to generate for testing improvements

  // Diversity
  enableSemanticDiversity: true,
  diversityTopicThreshold: 0.7,
  diversityVocabularyThreshold: 0.6,

  // Validation
  enableRedundancyDetection: true,
  redundancySimilarityThreshold: 0.85,
  minCharacterFileCompleteness: {
    bio: 3,
    lore: 5,
    knowledge: 10,
    postExamples: 8,
    topics: 10,
    adjectives: 15,
    styleAll: 5,
    stylePost: 5,
  },

  // BERT
  useSentenceTransformers: false, // Together.ai doesn't support sentence-transformers models
  bertWeightImportantTokens: true,
  importantTokenTypes: ["NOUN", "VERB", "ADJ", "ADV"],
}

// Global embedding cache
const embeddingCache = new Map<string, number[]>()
let cacheHits = 0
let cacheMisses = 0

type TwitterScrapeResult = {
  tweets: Tweet[]
  cursors: string[]
  contentStrings: string[]
  topContentStrings: string[]
  username: string
  authorId: string
  twitterName: string
  bio: string
}

type LLMProvider = "anthropic" | "openai" | "together"

type TrainingMetrics = {
  authenticityScore: number // 0-10 how authentic the posts sound
  styleConsistency: number // 0-10 how consistent the style is
  vocabularyMatch: number // 0-10 how well vocabulary matches
  topicAlignment: number // 0-10 how well topics align
  overallScore: number // weighted average of above
  // Additional tracking metrics (not used for evaluation)
  bertScore?: {
    precision: number
    recall: number
    f1: number
    weightedF1?: number // Weighted version with important tokens
  }
  cosineSimilarity?: number
  // Semantic diversity metrics
  semanticDiversity?: {
    topicDiversity: number // 0-1 how diverse topics are
    vocabularyRichness: number // 0-1 lexical diversity
    sentimentDistribution: number // 0-1 how well sentiment patterns match
  }
}

type TrainingIteration = {
  iteration: number
  metrics: TrainingMetrics
  improvements: string[]
  generatedSamples: string[]
}

type TrainingResult = {
  improvedCharacterFile: CharacterFile
  iterations: TrainingIteration[]
  finalMetrics: TrainingMetrics
  totalImprovement: number
  error: string | null
}

// Simple tokenization function (fallback if BERT tokenizer fails)
function simpleTokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 0)
}

const togetherKey = process.env.TOGETHER_API_KEY
if (!togetherKey) {
  throw new Error("TOGETHER_API_KEY is not set")
}
const client = new Together({
  apiKey: togetherKey,
})

// Calculate cosine similarity between two text embeddings
function calculateCosineSimilarity(
  embedding1: number[],
  embedding2: number[]
): number {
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

// Get text embeddings using Together AI with caching
async function getTextEmbeddings(
  texts: string[],
  config: TrainingConfig = DEFAULT_CONFIG
): Promise<number[][]> {
  try {
    // Check cache first
    const uncachedTexts: string[] = []
    const cachedEmbeddings = new Map<string, number[]>()

    for (const text of texts) {
      const cacheKey = `embedding:${text}`
      if (embeddingCache.has(cacheKey)) {
        cachedEmbeddings.set(text, embeddingCache.get(cacheKey)!)
        cacheHits++
      } else {
        uncachedTexts.push(text)
        cacheMisses++
      }
    }

    console.log(
      `📊 Embedding cache: ${cacheHits} hits, ${cacheMisses} misses (${((cacheHits / (cacheHits + cacheMisses)) * 100).toFixed(1)}% hit rate)`
    )

    // Get embeddings for uncached texts in batches
    const newEmbeddings: number[][] = []
    if (uncachedTexts.length > 0) {
      const batchSize = config.embeddingBatchSize

      for (let i = 0; i < uncachedTexts.length; i += batchSize) {
        const batch = uncachedTexts.slice(i, i + batchSize)
        console.log(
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
    console.error("Failed to get embeddings:", error)
    throw error
  }
}

// Calculate average cosine similarity between generated and real posts
async function calculateCosineSimilarityMetric(
  generatedPosts: string[],
  realPosts: string[],
  config: TrainingConfig = DEFAULT_CONFIG
): Promise<number> {
  try {
    console.log("📊 Calculating cosine similarity...")

    // Limit to reasonable sample sizes for performance
    const genSample = generatedPosts.slice(0, config.maxGeneratedPostsForCosine)
    const realSample = realPosts.slice(0, config.maxRealPostsForCosine)

    // Get embeddings for all texts
    const allTexts = [...genSample, ...realSample]
    const embeddings = await getTextEmbeddings(allTexts)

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

// Calculate BERT score between generated and real posts using proper BERT tokenization
async function calculateBERTScore(
  generatedPosts: string[],
  realPosts: string[],
  config: TrainingConfig = DEFAULT_CONFIG
): Promise<{ precision: number; recall: number; f1: number }> {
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
      const batchEmbeddings = await getTextEmbeddings(batch)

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

// Fallback BERT score calculation using simple tokenization
async function calculateBERTScoreWithSimpleTokenization(
  generatedPosts: string[],
  realPosts: string[],
  config: TrainingConfig = DEFAULT_CONFIG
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
    const tokenEmbeddings = await getTextEmbeddings(allTokens)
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

async function callLLM(
  prompt: string,
  model: LLMProvider
): Promise<string | null> {
  try {
    let client: any
    let apiKey: string | undefined
    let response: any

    switch (model) {
      case "together":
        const Together = (await import("together-ai")).default
        apiKey = process.env.TOGETHER_API_KEY
        if (!apiKey) throw new Error("TOGETHER_API_KEY not set")
        client = new Together({ apiKey })

        response = await client.chat.completions.create({
          model: "meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 2000,
          temperature: 0.3,
        })
        return response.choices[0]?.message?.content?.trim()

      case "anthropic":
        const Anthropic = (await import("@anthropic-ai/sdk")).default
        apiKey = process.env.ANTHROPIC_API_KEY
        if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set")
        client = new Anthropic({ apiKey })

        response = await client.messages.create({
          model: "claude-sonnet-4-20250514",
          max_tokens: 2000,
          temperature: 0.3,
          messages: [{ role: "user", content: prompt }],
        })
        return response.content[0]?.text?.trim()

      case "openai":
        const OpenAI = (await import("openai")).default
        apiKey = process.env.OPENAI_API_KEY
        if (!apiKey) throw new Error("OPENAI_API_KEY not set")
        client = new OpenAI({ apiKey })

        response = await client.chat.completions.create({
          model: "gpt-4o",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 2000,
          temperature: 0.3,
        })
        return response.choices[0]?.message?.content?.trim()

      default:
        throw new Error(`Unsupported model: ${model}`)
    }
  } catch (error) {
    console.error(`Error calling ${model}:`, error)
    return null
  }
}

function validateCharacterFile(
  characterFile: any,
  originalFile: CharacterFile
): CharacterFile {
  console.log("🔍 Validating character file structure...")

  // Ensure we have a valid object
  if (!characterFile || typeof characterFile !== "object") {
    console.warn("⚠️ Invalid character file object, using original")
    return originalFile
  }

  const validatedFile: CharacterFile = {
    bio: [],
    lore: [],
    knowledge: [],
    messageExamples: [],
    postExamples: [],
    topics: [],
    style: { all: [], chat: [], post: [] },
    adjectives: [],
  }

  // Validate bio
  if (Array.isArray(characterFile.bio)) {
    validatedFile.bio = characterFile.bio.filter(
      (item: any) => typeof item === "string"
    )
  } else if (typeof characterFile.bio === "string") {
    // If it's a single string, try to split it into sentences
    const sentences = characterFile.bio
      .split(/[.!?]+/)
      .filter((s: string) => s.trim().length > 10)
    validatedFile.bio =
      sentences.length > 0
        ? sentences.map((s: string) => s.trim())
        : originalFile.bio
  } else {
    validatedFile.bio = originalFile.bio
  }

  // Validate lore
  if (Array.isArray(characterFile.lore)) {
    validatedFile.lore = characterFile.lore.filter(
      (item: any) => typeof item === "string"
    )
  } else {
    validatedFile.lore = originalFile.lore
  }

  // Validate knowledge
  if (Array.isArray(characterFile.knowledge)) {
    validatedFile.knowledge = characterFile.knowledge.filter(
      (item: any) => typeof item === "string"
    )
  } else {
    validatedFile.knowledge = originalFile.knowledge
  }

  // Validate postExamples
  if (Array.isArray(characterFile.postExamples)) {
    validatedFile.postExamples = characterFile.postExamples.filter(
      (item: any) => typeof item === "string"
    )
  } else {
    validatedFile.postExamples = originalFile.postExamples
  }

  // Validate topics
  if (Array.isArray(characterFile.topics)) {
    validatedFile.topics = characterFile.topics.filter(
      (item: any) => typeof item === "string"
    )
  } else {
    validatedFile.topics = originalFile.topics
  }

  // Validate adjectives
  if (Array.isArray(characterFile.adjectives)) {
    validatedFile.adjectives = characterFile.adjectives.filter(
      (item: any) => typeof item === "string"
    )
  } else {
    validatedFile.adjectives = originalFile.adjectives
  }

  // Validate style
  if (characterFile.style && typeof characterFile.style === "object") {
    if (Array.isArray(characterFile.style.all)) {
      validatedFile.style.all = characterFile.style.all.filter(
        (item: any) => typeof item === "string"
      )
    } else {
      validatedFile.style.all = originalFile.style.all
    }

    if (Array.isArray(characterFile.style.chat)) {
      validatedFile.style.chat = characterFile.style.chat.filter(
        (item: any) => typeof item === "string"
      )
    } else {
      validatedFile.style.chat = originalFile.style.chat
    }

    if (Array.isArray(characterFile.style.post)) {
      validatedFile.style.post = characterFile.style.post.filter(
        (item: any) => typeof item === "string"
      )
    } else {
      validatedFile.style.post = originalFile.style.post
    }
  } else {
    validatedFile.style = originalFile.style
  }

  // Always preserve messageExamples from original (too complex to validate/regenerate)
  validatedFile.messageExamples = originalFile.messageExamples

  // Check if we have reasonable amounts of data
  const hasValidData =
    validatedFile.bio.length >= 3 &&
    validatedFile.lore.length >= 5 &&
    validatedFile.knowledge.length >= 10 &&
    validatedFile.postExamples.length >= 8 &&
    validatedFile.topics.length >= 10 &&
    validatedFile.adjectives.length >= 15 &&
    validatedFile.style.all.length >= 5 &&
    validatedFile.style.post.length >= 5

  if (!hasValidData) {
    console.warn("⚠️ Validated file has insufficient data, using original")
    return originalFile
  }

  console.log("✅ Character file validation successful")
  return validatedFile
}

async function generateTestPosts(
  characterFile: CharacterFile,
  model: LLMProvider,
  twitterName: string,
  username: string,
  count: number = 10
): Promise<string[]> {
  console.log(`Generating ${count} test posts for evaluation`)

  const result = await generatePosts(
    characterFile,
    count,
    model,
    twitterName,
    username
  )

  if (result.error) {
    console.warn(`Some posts failed to generate: ${result.error}`)
  }

  return result.data.map((post) => post.post)
}

async function evaluateAuthenticity(
  generatedPosts: string[],
  realPosts: string[],
  twitterName: string,
  model: LLMProvider
): Promise<TrainingMetrics> {
  const prompt = `You are evaluating how well AI-generated posts match a real person's authentic voice and style.

REAL POSTS from ${twitterName}:
${realPosts
  .slice(0, 20)
  .map((post, i) => `${i + 1}. ${post}`)
  .join("\n")}

GENERATED POSTS:
${generatedPosts.map((post, i) => `${i + 1}. ${post}`).join("\n")}

Evaluate the generated posts against the real posts on these criteria (score 0-10 for each):

1. AUTHENTICITY SCORE: How authentic do the generated posts sound compared to the real posts? Do they capture the person's unique voice, personality, and way of expressing ideas?

2. STYLE CONSISTENCY: How consistent is the writing style, tone, and approach between generated and real posts? Do they use similar sentence structures, vocabulary complexity, and communication patterns?

3. VOCABULARY MATCH: How well does the vocabulary, word choice, and phrasing in generated posts match the real posts? Do they use similar terminology, slang, or professional language?

4. TOPIC ALIGNMENT: How well do the topics and subject matter in generated posts align with what the person actually talks about in their real posts?

Respond with ONLY a JSON object in this format:
{
  "authenticityScore": 7.5,
  "styleConsistency": 8.2,
  "vocabularyMatch": 6.8,
  "topicAlignment": 9.1,
  "specificFeedback": [
    "Generated posts are too formal compared to the casual tone in real posts",
    "Missing the user's characteristic use of industry-specific terminology",
    "Topics are aligned but missing the personal anecdotes the user typically shares"
  ]
}`

  const response = await callLLM(prompt, model)

  if (!response) {
    console.error("Failed to get evaluation response")
    return {
      authenticityScore: 0,
      styleConsistency: 0,
      vocabularyMatch: 0,
      topicAlignment: 0,
      overallScore: 0,
    }
  }

  try {
    const evaluation = JSON.parse(response)
    const overallScore =
      (evaluation.authenticityScore || 0) * 0.4 +
      (evaluation.styleConsistency || 0) * 0.25 +
      (evaluation.vocabularyMatch || 0) * 0.2 +
      (evaluation.topicAlignment || 0) * 0.15

    return {
      authenticityScore: evaluation.authenticityScore || 0,
      styleConsistency: evaluation.styleConsistency || 0,
      vocabularyMatch: evaluation.vocabularyMatch || 0,
      topicAlignment: evaluation.topicAlignment || 0,
      overallScore: overallScore,
    }
  } catch (error) {
    console.error("Failed to parse evaluation response:", error)
    console.error("Raw response:", response)
    return {
      authenticityScore: 0,
      styleConsistency: 0,
      vocabularyMatch: 0,
      topicAlignment: 0,
      overallScore: 0,
    }
  }
}

async function generateImprovements(
  characterFile: CharacterFile,
  metrics: TrainingMetrics,
  generatedPosts: string[],
  realPosts: string[],
  twitterName: string,
  model: LLMProvider,
  maxRetries: number = 2
): Promise<{ improvements: string[]; updatedCharacterFile: CharacterFile }> {
  for (let retry = 0; retry <= maxRetries; retry++) {
    console.log(
      retry > 0
        ? `🔄 Retry ${retry}/${maxRetries} for improvements`
        : "🔧 Generating improvements..."
    )

    const prompt = `You are improving a character file to make AI-generated posts sound MORE like the real person.

CURRENT CHARACTER FILE:
Bio: ${characterFile.bio.slice(0, 3).join(" | ")} (${characterFile.bio.length} total)
Lore: ${characterFile.lore.slice(0, 5).join(" | ")} (${characterFile.lore.length} total)
Adjectives: ${characterFile.adjectives.slice(0, 10).join(", ")} (${characterFile.adjectives.length} total)
Knowledge: ${characterFile.knowledge.slice(0, 5).join(" | ")} (${characterFile.knowledge.length} total)
Style (all): ${characterFile.style.all.join(", ")}
Style (post): ${characterFile.style.post.join(", ")}
Topics: ${characterFile.topics.slice(0, 10).join(", ")} (${characterFile.topics.length} total)

PERFORMANCE SCORES:
- Authenticity: ${metrics.authenticityScore}/10
- Style Consistency: ${metrics.styleConsistency}/10
- Vocabulary Match: ${metrics.vocabularyMatch}/10
- Topic Alignment: ${metrics.topicAlignment}/10

REAL POSTS from ${twitterName}:
${realPosts
  .slice(0, 15)
  .map((post, i) => `${i + 1}. ${post}`)
  .join("\n")}

GENERATED POSTS (that need improvement):
${generatedPosts
  .slice(0, 5)
  .map((post, i) => `${i + 1}. ${post}`)
  .join("\n")}

CRITICAL: You MUST return a valid JSON object with the EXACT structure below. All arrays must be arrays of strings, not single strings.

{
  "improvements": [
    "specific improvement 1",
    "specific improvement 2",
    "specific improvement 3"
  ],
  "updatedCharacterFile": {
    "bio": ["bio statement 1", "bio statement 2", "bio statement 3", "bio statement 4", "bio statement 5"],
    "lore": ["lore 1", "lore 2", "lore 3", "lore 4", "lore 5", "lore 6", "lore 7", "lore 8", "lore 9", "lore 10"],
    "adjectives": ["adj1", "adj2", "adj3", "adj4", "adj5", "adj6", "adj7", "adj8", "adj9", "adj10", "adj11", "adj12", "adj13", "adj14", "adj15", "adj16", "adj17", "adj18", "adj19", "adj20"],
    "knowledge": ["knowledge 1", "knowledge 2", "knowledge 3", "knowledge 4", "knowledge 5", "knowledge 6", "knowledge 7", "knowledge 8", "knowledge 9", "knowledge 10", "knowledge 11", "knowledge 12", "knowledge 13", "knowledge 14", "knowledge 15"],
    "style": {
      "all": ["trait1", "trait2", "trait3", "trait4", "trait5", "trait6", "trait7", "trait8"],
      "chat": ["chat1", "chat2", "chat3", "chat4", "chat5", "chat6", "chat7", "chat8"],
      "post": ["post1", "post2", "post3", "post4", "post5", "post6", "post7", "post8"]
    },
    "topics": ["topic1", "topic2", "topic3", "topic4", "topic5", "topic6", "topic7", "topic8", "topic9", "topic10", "topic11", "topic12", "topic13", "topic14", "topic15"],
    "postExamples": ["example1", "example2", "example3", "example4", "example5", "example6", "example7", "example8", "example9", "example10"]
  }
}

Focus on the LOWEST scoring metrics. Keep similar counts as the original but improve content quality. DO NOT return single long strings - use proper arrays.`

    const response = await callLLM(prompt, model)

    if (!response) {
      console.error("Failed to generate improvements")
      continue
    }

    try {
      const result = JSON.parse(response)

      if (!result.updatedCharacterFile) {
        console.error("Missing updatedCharacterFile in response")
        continue
      }

      // Validate the structure before returning
      const validatedFile = validateCharacterFile(
        result.updatedCharacterFile,
        characterFile
      )

      // Check if validation resulted in meaningful changes
      const hasChanges =
        JSON.stringify(validatedFile.bio) !==
          JSON.stringify(characterFile.bio) ||
        JSON.stringify(validatedFile.style) !==
          JSON.stringify(characterFile.style) ||
        JSON.stringify(validatedFile.adjectives) !==
          JSON.stringify(characterFile.adjectives)

      if (!hasChanges) {
        console.warn("⚠️ No meaningful changes detected in improvements")
        if (retry < maxRetries) continue
      }

      console.log("✅ Successfully generated and validated improvements")
      return {
        improvements: result.improvements || [],
        updatedCharacterFile: validatedFile,
      }
    } catch (error) {
      console.error(
        `Failed to parse improvements response (attempt ${retry + 1}):`,
        error
      )
      if (retry < maxRetries) {
        console.log("Raw response:", response?.substring(0, 500) + "...")
        continue
      }
    }
  }

  console.error(
    "❌ All improvement generation attempts failed, using original character file"
  )
  return { improvements: [], updatedCharacterFile: characterFile }
}

// Calculate semantic diversity metrics
async function calculateSemanticDiversity(
  generatedPosts: string[],
  realPosts: string[],
  config: TrainingConfig = DEFAULT_CONFIG
): Promise<{
  topicDiversity: number
  vocabularyRichness: number
  sentimentDistribution: number
}> {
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
  config: TrainingConfig
): Promise<number> {
  try {
    // Get embeddings for both sets
    const genEmbeddings = await getTextEmbeddings(
      generatedPosts.slice(0, config.maxGeneratedPostsForCosine),
      config
    )
    const realEmbeddings = await getTextEmbeddings(
      realPosts.slice(0, config.maxRealPostsForCosine),
      config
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
  config: TrainingConfig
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

// Simple sentiment analysis based on word lists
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

// Calculate sentiment distribution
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

// Redundancy detection for character files
async function detectAndRemoveRedundancy(
  characterFile: CharacterFile,
  config: TrainingConfig = DEFAULT_CONFIG
): Promise<CharacterFile> {
  try {
    if (!config.enableRedundancyDetection) {
      return characterFile
    }

    console.log("🔍 Detecting and removing redundancy in character file...")

    const cleanedFile: CharacterFile = {
      bio: await removeRedundantEntries(characterFile.bio, config),
      lore: await removeRedundantEntries(characterFile.lore, config),
      knowledge: await removeRedundantEntries(characterFile.knowledge, config),
      postExamples: await removeRedundantEntries(
        characterFile.postExamples,
        config
      ),
      topics: await removeRedundantEntries(characterFile.topics, config),
      adjectives: removeDuplicateStrings(characterFile.adjectives),
      style: {
        all: await removeRedundantEntries(characterFile.style.all, config),
        chat: await removeRedundantEntries(characterFile.style.chat, config),
        post: await removeRedundantEntries(characterFile.style.post, config),
      },
      messageExamples: characterFile.messageExamples, // Keep message examples as-is (too complex)
    }

    // Log redundancy removal stats
    const originalTotal =
      characterFile.bio.length +
      characterFile.lore.length +
      characterFile.knowledge.length +
      characterFile.postExamples.length +
      characterFile.topics.length +
      characterFile.adjectives.length +
      characterFile.style.all.length +
      characterFile.style.chat.length +
      characterFile.style.post.length
    const cleanedTotal =
      cleanedFile.bio.length +
      cleanedFile.lore.length +
      cleanedFile.knowledge.length +
      cleanedFile.postExamples.length +
      cleanedFile.topics.length +
      cleanedFile.adjectives.length +
      cleanedFile.style.all.length +
      cleanedFile.style.chat.length +
      cleanedFile.style.post.length

    const removedCount = originalTotal - cleanedTotal
    if (removedCount > 0) {
      console.log(
        `🔍 Removed ${removedCount} redundant entries (${((removedCount / originalTotal) * 100).toFixed(1)}% reduction)`
      )
    }

    return cleanedFile
  } catch (error) {
    console.error("Error in redundancy detection:", error)
    return characterFile
  }
}

// Remove redundant entries using semantic similarity
async function removeRedundantEntries(
  entries: string[],
  config: TrainingConfig,
  maxEntries: number = 50 // Limit for performance
): Promise<string[]> {
  try {
    if (entries.length <= 1) return entries

    // Limit entries for performance
    const limitedEntries = entries.slice(0, maxEntries)

    // Get embeddings for all entries
    const embeddings = await getTextEmbeddings(limitedEntries, config)

    // Find redundant entries
    const toRemove = new Set<number>()

    for (let i = 0; i < limitedEntries.length; i++) {
      if (toRemove.has(i)) continue

      for (let j = i + 1; j < limitedEntries.length; j++) {
        if (toRemove.has(j)) continue

        const similarity = calculateCosineSimilarity(
          embeddings[i],
          embeddings[j]
        )

        if (similarity > config.redundancySimilarityThreshold) {
          // Keep the longer/more detailed entry
          if (limitedEntries[i].length >= limitedEntries[j].length) {
            toRemove.add(j)
          } else {
            toRemove.add(i)
            break // Move to next i since this one is being removed
          }
        }
      }
    }

    // Return entries without redundant ones
    const filtered = limitedEntries.filter((_, index) => !toRemove.has(index))

    // Add back any entries that were beyond the limit
    if (entries.length > maxEntries) {
      filtered.push(...entries.slice(maxEntries))
    }

    return filtered
  } catch (error) {
    console.error("Error removing redundant entries:", error)
    return entries
  }
}

// Simple duplicate string removal
function removeDuplicateStrings(strings: string[]): string[] {
  return [...new Set(strings.map((s) => s.toLowerCase()))].map(
    (s) => strings.find((orig) => orig.toLowerCase() === s) || s
  )
}

export default async function trainCharacter(
  characterFile: CharacterFile,
  realData: TwitterScrapeResult[],
  model: LLMProvider,
  maxIterations: number = DEFAULT_CONFIG.defaultMaxIterations,
  config: TrainingConfig = DEFAULT_CONFIG
): Promise<TrainingResult> {
  const CUTOFF_SCORE = config.earlyStoppingScore
  try {
    console.log(
      `🚀 Starting character training with ${model} (max ${maxIterations} iterations)`
    )
    console.log(
      `⚙️ Config: Parallel=${config.parallelMetricCalculation}, Diversity=${config.enableSemanticDiversity}, Redundancy=${config.enableRedundancyDetection}`
    )

    // Apply redundancy detection to initial character file
    let currentCharacterFile = await detectAndRemoveRedundancy(
      characterFile,
      config
    )

    if (!realData || realData.length === 0) {
      return {
        improvedCharacterFile: characterFile,
        iterations: [],
        finalMetrics: {
          authenticityScore: 0,
          styleConsistency: 0,
          vocabularyMatch: 0,
          topicAlignment: 0,
          overallScore: 0,
        },
        totalImprovement: 0,
        error: "No real data provided for training",
      }
    }

    const mainUser = realData[0]
    const realPosts = mainUser.contentStrings.slice(
      0,
      config.maxRealPostsForEvaluation
    )
    const iterations: TrainingIteration[] = []
    let previousScore = 0

    console.log(
      `📊 Training data: ${realPosts.length} real posts from @${mainUser.username}`
    )

    for (let i = 0; i < maxIterations; i++) {
      console.log(`\n🔄 Starting iteration ${i + 1}/${maxIterations}`)

      // Generate test posts with current character file
      const generatedPosts = await generateTestPosts(
        currentCharacterFile,
        model,
        mainUser.twitterName,
        mainUser.username,
        config.maxGeneratedPostsForEvaluation
      )

      if (generatedPosts.length === 0) {
        console.error(`❌ Failed to generate test posts in iteration ${i + 1}`)
        break
      }

      console.log(`✅ Generated ${generatedPosts.length} test posts`)

      // Evaluate current performance
      console.log(`📈 Evaluating authenticity...`)
      const metrics = await evaluateAuthenticity(
        generatedPosts,
        realPosts,
        mainUser.twitterName,
        model
      )

      // Calculate additional tracking metrics with parallel processing
      try {
        if (config.parallelMetricCalculation) {
          const [bertScore, cosineSimilarity, semanticDiversity] =
            await Promise.all([
              calculateBERTScore(generatedPosts, realPosts, config),
              calculateCosineSimilarityMetric(
                generatedPosts,
                realPosts,
                config
              ),
              calculateSemanticDiversity(generatedPosts, realPosts, config),
            ])

          metrics.bertScore = bertScore
          metrics.cosineSimilarity = cosineSimilarity
          metrics.semanticDiversity = semanticDiversity
        } else {
          // Sequential calculation
          metrics.bertScore = await calculateBERTScore(
            generatedPosts,
            realPosts,
            config
          )
          metrics.cosineSimilarity = await calculateCosineSimilarityMetric(
            generatedPosts,
            realPosts,
            config
          )
          metrics.semanticDiversity = await calculateSemanticDiversity(
            generatedPosts,
            realPosts,
            config
          )
        }
      } catch (error) {
        console.warn("⚠️ Failed to calculate tracking metrics:", error)
        // Continue without these metrics - they're optional
      }

      console.log(`📊 Iteration ${i + 1} Scores:`)
      console.log(`   Authenticity: ${metrics.authenticityScore.toFixed(1)}/10`)
      console.log(
        `   Style Consistency: ${metrics.styleConsistency.toFixed(1)}/10`
      )
      console.log(
        `   Vocabulary Match: ${metrics.vocabularyMatch.toFixed(1)}/10`
      )
      console.log(`   Topic Alignment: ${metrics.topicAlignment.toFixed(1)}/10`)
      console.log(`   Overall Score: ${metrics.overallScore.toFixed(1)}/10`)

      // Log tracking metrics if available
      if (metrics.bertScore) {
        console.log(
          `   BERT F1: ${metrics.bertScore.f1.toFixed(3)} (P: ${metrics.bertScore.precision.toFixed(3)}, R: ${metrics.bertScore.recall.toFixed(3)})`
        )
        if (metrics.bertScore.weightedF1) {
          console.log(
            `   Weighted BERT F1: ${metrics.bertScore.weightedF1.toFixed(3)}`
          )
        }
      }
      if (metrics.cosineSimilarity !== undefined) {
        console.log(
          `   Cosine Similarity: ${metrics.cosineSimilarity.toFixed(3)}`
        )
      }
      if (metrics.semanticDiversity) {
        console.log(
          `   Diversity - Topic: ${metrics.semanticDiversity.topicDiversity.toFixed(3)}, Vocab: ${metrics.semanticDiversity.vocabularyRichness.toFixed(3)}, Sentiment: ${metrics.semanticDiversity.sentimentDistribution.toFixed(3)}`
        )
      }

      // Check for improvement
      const improvement = metrics.overallScore - previousScore
      if (i > 0) {
        console.log(
          `📈 Improvement: ${improvement > 0 ? "+" : ""}${improvement.toFixed(1)}`
        )
      }

      // Store iteration data first
      let improvements: string[] = []
      iterations.push({
        iteration: i + 1,
        metrics,
        improvements, // Will be updated if improvements are generated
        generatedSamples: generatedPosts.slice(0, 3), // Store first 3 as samples
      })

      // Generate improvements if not the last iteration
      if (i < maxIterations - 1) {
        console.log(`🔧 Generating improvements...`)
        const improvementResult = await generateImprovements(
          currentCharacterFile,
          metrics,
          generatedPosts,
          realPosts,
          mainUser.twitterName,
          model,
          config.maxImprovementRetries
        )

        improvements = improvementResult.improvements

        if (config.testImprovementsBeforeApplying) {
          // Test the improved character file to see if it actually performs better
          console.log(`🧪 Testing improved character file...`)
          const testPosts = await generateTestPosts(
            improvementResult.updatedCharacterFile,
            model,
            mainUser.twitterName,
            mainUser.username,
            config.improvementTestPostCount
          )

          if (testPosts.length > 0) {
            const testMetrics = await evaluateAuthenticity(
              testPosts,
              realPosts,
              mainUser.twitterName,
              model
            )

            console.log(
              `🧪 Test Score: ${testMetrics.overallScore.toFixed(1)}/10 (Current: ${metrics.overallScore.toFixed(1)}/10)`
            )

            // Only keep improvements if they actually improve performance
            if (testMetrics.overallScore > metrics.overallScore) {
              console.log(
                `✅ Improvement confirmed! Keeping updated character file.`
              )
              currentCharacterFile = await detectAndRemoveRedundancy(
                improvementResult.updatedCharacterFile,
                config
              )

              console.log(`✨ Applied ${improvements.length} improvements:`)
              improvements.forEach((imp, idx) =>
                console.log(`   ${idx + 1}. ${imp}`)
              )
            } else {
              console.log(
                `❌ No improvement detected. Keeping original character file.`
              )
              improvements = [] // Clear improvements since they didn't help
            }
          } else {
            console.log(
              `❌ Failed to generate test posts. Keeping original character file.`
            )
            improvements = []
          }
        } else {
          // Apply improvements without testing (original behavior)
          console.log(
            `✨ Applying ${improvements.length} improvements without testing:`
          )
          currentCharacterFile = await detectAndRemoveRedundancy(
            improvementResult.updatedCharacterFile,
            config
          )
          improvements.forEach((imp, idx) =>
            console.log(`   ${idx + 1}. ${imp}`)
          )
        }

        // Update the stored iteration with actual improvements applied
        iterations[iterations.length - 1].improvements = improvements
      }

      previousScore = metrics.overallScore

      // Early stopping if we achieve high scores
      if (metrics.overallScore >= CUTOFF_SCORE) {
        console.log(
          `🎯 Achieved high score (${metrics.overallScore.toFixed(1)}/10), stopping early`
        )
        break
      }

      // Delay between iterations to avoid rate limiting
      if (i < maxIterations - 1) {
        console.log(`⏳ Waiting before next iteration...`)
        await new Promise((resolve) =>
          setTimeout(resolve, config.iterationDelay)
        )
      }
    }

    const finalMetrics = iterations[iterations.length - 1].metrics
    const initialScore = iterations[0]?.metrics.overallScore || 0
    const totalImprovement = finalMetrics.overallScore - initialScore

    console.log(`\n🏁 Training Complete!`)
    console.log(`📊 Final Score: ${finalMetrics.overallScore.toFixed(1)}/10`)
    console.log(
      `📈 Total Improvement: ${totalImprovement > 0 ? "+" : ""}${totalImprovement.toFixed(1)}`
    )
    console.log(`🔄 Iterations: ${iterations.length}`)

    return {
      improvedCharacterFile: currentCharacterFile,
      iterations,
      finalMetrics,
      totalImprovement,
      error: null,
    }
  } catch (error) {
    console.error("❌ Error in trainCharacter:", error)
    return {
      improvedCharacterFile: characterFile,
      iterations: [],
      finalMetrics: {
        authenticityScore: 0,
        styleConsistency: 0,
        vocabularyMatch: 0,
        topicAlignment: 0,
        overallScore: 0,
      },
      totalImprovement: 0,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
