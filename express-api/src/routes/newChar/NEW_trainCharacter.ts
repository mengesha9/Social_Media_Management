import { Tweet } from "rettiwt-api"
import { CharacterFile } from "./NEW_createCharacterFile"
import generatePosts from "./NEW_generatePosts"
import Together from "together-ai"
import {
  tokenizeText,
  tokenizeBatch,
  initializeBertTokenizer,
} from "../../character/refinement/newLoop/tokenizer/bertTokenizer"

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
  }
  cosineSimilarity?: number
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

// Get text embeddings using Together AI
async function getTextEmbeddings(texts: string[]): Promise<number[][]> {
  try {
    const response = await client.embeddings.create({
      model: "togethercomputer/m2-bert-80M-32k-retrieval",
      input: texts,
    })
    return response.data.map((item: any) => item.embedding)
  } catch (error) {
    console.error("Failed to get embeddings:", error)
    throw error
  }
}

// Calculate average cosine similarity between generated and real posts
async function calculateCosineSimilarityMetric(
  generatedPosts: string[],
  realPosts: string[]
): Promise<number> {
  try {
    console.log("📊 Calculating cosine similarity...")

    // Limit to reasonable sample sizes for performance
    const genSample = generatedPosts.slice(0, 10)
    const realSample = realPosts.slice(0, 20)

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
  realPosts: string[]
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
        realPosts
      )
    }

    // Limit to reasonable sample sizes for performance
    const genSample = generatedPosts.slice(0, 8)
    const realSample = realPosts.slice(0, 15)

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
  realPosts: string[]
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

export default async function trainCharacter(
  characterFile: CharacterFile,
  realData: TwitterScrapeResult[],
  model: LLMProvider,
  maxIterations: number = 3
): Promise<TrainingResult> {
  const CUTOFF_SCORE = 9
  try {
    console.log(
      `🚀 Starting character training with ${model} (max ${maxIterations} iterations)`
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
    const realPosts = mainUser.contentStrings.slice(0, 50) // Use up to 50 real posts
    const iterations: TrainingIteration[] = []
    let currentCharacterFile = { ...characterFile }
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
        8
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

      // Calculate additional tracking metrics (BERT score and cosine similarity)
      // These are for internal tracking only and don't affect the training process
      try {
        const [bertScore, cosineSimilarity] = await Promise.all([
          calculateBERTScore(generatedPosts, realPosts),
          calculateCosineSimilarityMetric(generatedPosts, realPosts),
        ])

        metrics.bertScore = bertScore
        metrics.cosineSimilarity = cosineSimilarity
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
      }
      if (metrics.cosineSimilarity !== undefined) {
        console.log(
          `   Cosine Similarity: ${metrics.cosineSimilarity.toFixed(3)}`
        )
      }

      // Check for improvement
      const improvement = metrics.overallScore - previousScore
      if (i > 0) {
        console.log(
          `📈 Improvement: ${improvement > 0 ? "+" : ""}${improvement.toFixed(1)}`
        )
      }

      // Generate improvements if not the last iteration
      let improvements: string[] = []
      if (i < maxIterations - 1) {
        console.log(`🔧 Generating improvements...`)
        const improvementResult = await generateImprovements(
          currentCharacterFile,
          metrics,
          generatedPosts,
          realPosts,
          mainUser.twitterName,
          model
        )

        improvements = improvementResult.improvements
        currentCharacterFile = improvementResult.updatedCharacterFile

        console.log(`✨ Applied ${improvements.length} improvements:`)
        improvements.forEach((imp, idx) => console.log(`   ${idx + 1}. ${imp}`))
      }

      // Store iteration data
      iterations.push({
        iteration: i + 1,
        metrics,
        improvements,
        generatedSamples: generatedPosts.slice(0, 3), // Store first 3 as samples
      })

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
        await new Promise((resolve) => setTimeout(resolve, 2000))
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
