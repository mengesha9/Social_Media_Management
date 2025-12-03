import type { InferSelectModel, charactersTable } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { z } from "zod"

// Configurable thresholds
export const AUTO_REPLY_CONFIG = {
  SPAM_THRESHOLD: 0.7,
  TOXICITY_THRESHOLD: 0.8,
  MIN_CONTENT_LENGTH: 3,
  MIN_TOPIC_SIMILARITY: 0.6,
  OPT_OUT_KEYWORDS: ["stop", "unsubscribe", "don't respond", "do not respond", "leave me alone"],
}

export interface ReplyClassification {
  isSpam: boolean
  isInappropriate: boolean
  intent: "question" | "agreement" | "criticism" | "neutral" | "promotion"
  topicSimilarity: number
  shouldAutoRespond: boolean
  moderationScore: {
    spam: number
    toxicity: number
    safe: boolean
  }
}

/**
 * Classify incoming reply for auto-response eligibility
 */
export async function classifyReply(
  replyContent: string,
  agentCharacter: InferSelectModel<typeof charactersTable>,
  parentPostContent?: string,
): Promise<ReplyClassification> {
  try {
    // 1. Basic validation
    if (replyContent.length < AUTO_REPLY_CONFIG.MIN_CONTENT_LENGTH) {
      return {
        isSpam: false,
        isInappropriate: false,
        intent: "neutral",
        topicSimilarity: 0,
        shouldAutoRespond: false,
        moderationScore: { spam: 0, toxicity: 0, safe: true },
      }
    }

    // 2. Check for opt-out keywords
    const hasOptOut = AUTO_REPLY_CONFIG.OPT_OUT_KEYWORDS.some((keyword) =>
      replyContent.toLowerCase().includes(keyword),
    )

    if (hasOptOut) {
      logger.info(`Reply contains opt-out keyword, skipping auto-response`)
      return {
        isSpam: false,
        isInappropriate: false,
        intent: "neutral",
        topicSimilarity: 0,
        shouldAutoRespond: false,
        moderationScore: { spam: 0, toxicity: 0, safe: true },
      }
    }

    // 3. Spam & toxicity detection
    const spamScore = detectSpam(replyContent)
    const toxicityScore = detectToxicity(replyContent)

    // 4. Topic similarity (if parent post content provided)
    let topicSimilarity = 1.0 // Default to full similarity if no parent content
    if (parentPostContent) {
      topicSimilarity = await calculateTopicSimilarity(replyContent, parentPostContent)
      logger.info(`Topic similarity score: ${topicSimilarity.toFixed(2)}`)
    }

    // 5. LLM-based intent classification
    const intentResult = await classifyIntent(replyContent, agentCharacter)

    const isSpam = spamScore > AUTO_REPLY_CONFIG.SPAM_THRESHOLD
    const isInappropriate = toxicityScore > AUTO_REPLY_CONFIG.TOXICITY_THRESHOLD
    const isRelevant = topicSimilarity >= AUTO_REPLY_CONFIG.MIN_TOPIC_SIMILARITY

    return {
      isSpam,
      isInappropriate,
      intent: intentResult.intent,
      topicSimilarity,
      shouldAutoRespond: intentResult.shouldRespond && !isSpam && !isInappropriate && isRelevant,
      moderationScore: {
        spam: spamScore,
        toxicity: toxicityScore,
        safe: !isInappropriate,
      },
    }
  } catch (error) {
    logger.error("Error classifying reply:", error)
    // Default to safe behavior (don't auto-respond on error)
    return {
      isSpam: false,
      isInappropriate: false,
      intent: "neutral",
      topicSimilarity: 0,
      shouldAutoRespond: false,
      moderationScore: { spam: 0, toxicity: 0, safe: true },
    }
  }
}

/**
 * Calculate topic similarity between reply and parent post
 * Returns score 0-1 (0 = unrelated, 1 = highly related)
 */
async function calculateTopicSimilarity(
  replyContent: string,
  parentPostContent: string,
): Promise<number> {
  const prompt = `Analyze how related a reply is to the original post.

Original Post: "${parentPostContent}"

Reply: "${replyContent}"

Calculate a similarity score from 0 to 1:
- 1.0 = Directly addresses the post topic
- 0.8 = Related to post topic
- 0.6 = Somewhat related
- 0.4 = Tangentially related
- 0.2 = Barely related
- 0.0 = Completely unrelated

Examples:
- Post: "AI will transform healthcare" | Reply: "What about data privacy?" → 0.9 (directly related)
- Post: "AI will transform healthcare" | Reply: "Nice weather today!" → 0.1 (unrelated)
- Post: "AI will transform healthcare" | Reply: "Thanks for sharing!" → 0.5 (generic)

Respond with JSON only.`

  const schema = z.object({
    similarity: z.number().min(0).max(1),
    reasoning: z.string(),
  })

  try {
    const result = await callLLM<z.infer<typeof schema>>(prompt, {
      apiKey: process.env.ANTHROPIC_API_KEY!,
      maxTokens: 200,
      maxTimeout: 20000,
      zodSchema: schema,
    })

    return result?.similarity || 0
  } catch (error) {
    logger.error("Error calculating topic similarity:", error)
    return 0 // Default to not similar on error
  }
}

/**
 * Simple spam detection (heuristic-based)
 * Returns score 0-1 (0 = not spam, 1 = definitely spam)
 */
function detectSpam(content: string): number {
  let score = 0

  // Check for excessive links
  const linkCount = (content.match(/https?:\/\//g) || []).length
  if (linkCount > 2) score += 0.3
  if (linkCount > 4) score += 0.3

  // Check for excessive caps
  const capsRatio = (content.match(/[A-Z]/g) || []).length / content.length
  if (capsRatio > 0.5) score += 0.2

  // Check for promotional keywords
  const promoKeywords = ["buy now", "click here", "limited time", "offer", "discount", "free money"]
  const hasPromo = promoKeywords.some((kw) => content.toLowerCase().includes(kw))
  if (hasPromo) score += 0.3

  // Check for excessive emojis
  const emojiCount = (content.match(/[\u{1F300}-\u{1F9FF}]/gu) || []).length
  if (emojiCount > 5) score += 0.2

  return Math.min(score, 1)
}

/**
 * Simple toxicity detection (heuristic-based)
 * Returns score 0-1 (0 = not toxic, 1 = very toxic)
 * Note: For production, consider using a proper moderation API
 */
function detectToxicity(content: string): number {
  let score = 0

  // Check for common toxic patterns
  const toxicKeywords = [
    "fuck",
    "shit",
    "idiot",
    "stupid",
    "dumb",
    "hate",
    "kill",
    "die",
    "scam",
    "fraud",
  ]
  const hasToxic = toxicKeywords.some((kw) => content.toLowerCase().includes(kw))
  if (hasToxic) score += 0.5

  // Check for excessive exclamation marks
  const exclamationCount = (content.match(/!/g) || []).length
  if (exclamationCount > 3) score += 0.2

  // Check for all caps words
  const allCapsWords = content
    .split(" ")
    .filter((word) => word === word.toUpperCase() && word.length > 3)
  if (allCapsWords.length > 2) score += 0.3

  return Math.min(score, 1)
}

/**
 * Classify intent using LLM
 */
async function classifyIntent(
  content: string,
  character: InferSelectModel<typeof charactersTable>,
): Promise<{
  intent: "question" | "agreement" | "criticism" | "neutral" | "promotion"
  shouldRespond: boolean
  reasoning: string
}> {
  const prompt = `You are analyzing a reply to determine if the AI agent should respond.

Agent: ${character.name}
Agent bio: ${character.bio.slice(0, 2).join(". ")}

Reply content: "${content}"

Classify the intent and determine if a response is appropriate.

Consider:
- Questions deserve responses
- Genuine engagement (agreements, thoughtful criticism) deserves responses
- Spam, promotional content, or low-quality replies should be ignored

Respond with JSON only.`

  const schema = z.object({
    intent: z.enum(["question", "agreement", "criticism", "neutral", "promotion"]),
    shouldRespond: z.boolean(),
    reasoning: z.string(),
  })

  try {
    const result = await callLLM<z.infer<typeof schema>>(prompt, {
      apiKey: process.env.ANTHROPIC_API_KEY!,
      maxTokens: 300,
      maxTimeout: 30000,
      zodSchema: schema,
    })

    return result || { intent: "neutral", shouldRespond: false, reasoning: "Failed to classify" }
  } catch (error) {
    logger.error("Error classifying intent with LLM:", error)
    return { intent: "neutral", shouldRespond: false, reasoning: "Error during classification" }
  }
}
