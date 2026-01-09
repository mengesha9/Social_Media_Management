import callLLM from "@squib/llm"
import logger from "@squib/logger"
import z from "zod"
import { CharacterFile } from "../client"

type RedundancyAnalysis = {
  redundantItems: {
    content: string
    foundIn: string[]
    shouldRemoveFrom: string[]
    keepIn: string
    reasoning: string
  }[]
}

export default async function removeRedundancy(
  characterFile: CharacterFile,
): Promise<CharacterFile> {
  logger.info("[Remove Redundancy] Starting redundancy analysis and removal")

  try {
    // Step 1: Identify redundancies using LLM analysis
    const redundancyAnalysis = await analyzeRedundancies(characterFile)

    if (redundancyAnalysis.redundantItems.length === 0) {
      logger.info("[Remove Redundancy] No redundancies found")
      return characterFile
    }

    logger.info(
      `[Remove Redundancy] Found ${redundancyAnalysis.redundantItems.length} redundant items to clean up`,
    )

    // Step 2: Validate and clean the analysis results
    const validatedAnalysis = validateRedundancyAnalysis(redundancyAnalysis)

    if (validatedAnalysis.redundantItems.length === 0) {
      logger.info("[Remove Redundancy] No valid redundancies after validation")
      return characterFile
    }

    // Step 3: Remove redundancies based on analysis
    const cleanedCharacterFile = removeIdentifiedRedundancies(characterFile, validatedAnalysis)

    logger.info("[Remove Redundancy] Redundancy removal completed")
    return cleanedCharacterFile
  } catch (error) {
    logger.error("[Remove Redundancy] Error during redundancy removal:", error)
    logger.info("[Remove Redundancy] Returning original character file due to error")
    return characterFile
  }
}

// Analyze character file for redundancies using LLM
async function analyzeRedundancies(characterFile: CharacterFile): Promise<RedundancyAnalysis> {
  const prompt = `Analyze this character file for redundant information across different properties. Identify content that appears in multiple places and determine where it should be kept based on relevance.

**PROPERTY HIERARCHY (most appropriate location for each type of content):**
- **Technical skills/expertise** → knowledge (not bio, topics, lore)
- **Personal background/history** → bio or lore (not knowledge, topics)
- **Discussion interests/topics** → topics (not knowledge, bio)
- **Communication patterns** → style (not adjectives, bio)
- **Personality descriptors** → adjectives (not bio, lore)
- **Professional experience** → bio (not knowledge unless it's a specific skill)
- **Company/location mentions** → bio (not lore unless it's a story)

**CHARACTER FILE:**

**Bio:**
${characterFile.bio.map((item, i) => `${i + 1}. ${item}`).join("\n")}

**Knowledge:**
${characterFile.knowledge.map((item, i) => `${i + 1}. ${item}`).join("\n")}

**Topics:**
${characterFile.topics.map((item, i) => `${i + 1}. ${item}`).join("\n")}

**Lore:**
${characterFile.lore.map((item, i) => `${i + 1}. ${item}`).join("\n")}

**Adjectives:**
${characterFile.adjectives.join(", ")}

**Style (all):**
${characterFile.style.all.map((item, i) => `${i + 1}. ${item}`).join("\n")}

**Style (chat):**
${characterFile.style.chat.map((item, i) => `${i + 1}. ${item}`).join("\n")}

**Style (post):**
${characterFile.style.post.map((item, i) => `${i + 1}. ${item}`).join("\n")}

**Post Examples:**
${characterFile.postExamples
  .slice(0, 5)
  .map((item, i) => `${i + 1}. ${item}`)
  .join("\n")}

**IMPORTANT PROPERTY NAMING RULES:**
- Use EXACT property names from the list: "bio", "knowledge", "topics", "lore", "adjectives", "Style (all)", "Style (chat)", "Style (post)", "postExamples"
- Do NOT use variations like "Bio", "Knowledge", "Topics", etc.
- Do NOT use generic "style" - always specify "Style (all)", "Style (chat)", or "Style (post)"
- Do NOT use "Post Examples" - use "postExamples"

Find redundant content that appears across multiple properties. For each redundancy:
1. Identify the core concept/information
2. List all properties where it appears (using exact property names above)
3. Determine the most appropriate property based on the hierarchy
4. Specify which properties to remove it from

Focus on significant redundancies, not minor word overlaps. Only include items that appear substantially in multiple properties. Use only the exact property names specified above.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  try {
    const response = await callLLM<RedundancyAnalysis>(prompt, {
      apiKey: process.env.GROQ_API_KEY || process.env.ANTHROPIC_API_KEY!,
      provider: "groq",
      modelSize: "small",
      maxTokens: 4000,
      zodSchema: z.object({
        redundantItems: z.array(
          z.object({
            content: z.string(),
            foundIn: z.array(z.string()),
            shouldRemoveFrom: z.array(z.string()),
            keepIn: z.string(),
            reasoning: z.string(),
          }),
        ),
      }),
    })

    if (!response) {
      return { redundantItems: [] }
    }
    return response
  } catch (error) {
    logger.error("[Remove Redundancy] Error analyzing redundancies:", error)
    return { redundantItems: [] }
  }
}

// Validate and clean redundancy analysis results
function validateRedundancyAnalysis(analysis: RedundancyAnalysis): RedundancyAnalysis {
  const validatedItems = analysis.redundantItems.filter((item) => {
    // Check if all required fields are present
    if (!item.content || !item.foundIn || !item.shouldRemoveFrom || !item.keepIn) {
      logger.warn(`[Remove Redundancy] Skipping invalid redundancy item: missing required fields`)
      return false
    }

    // Check if arrays are valid
    if (!Array.isArray(item.foundIn) || !Array.isArray(item.shouldRemoveFrom)) {
      logger.warn(`[Remove Redundancy] Skipping invalid redundancy item: invalid arrays`)
      return false
    }

    // Check if content is not empty
    if (item.content.trim().length === 0) {
      logger.warn(`[Remove Redundancy] Skipping redundancy item with empty content`)
      return false
    }

    // Check if properties are valid (prefer exact names from prompt)
    const validProperties = [
      // Exact names from prompt (preferred)
      "bio",
      "knowledge",
      "topics",
      "lore",
      "adjectives",
      "postExamples",
      "Style (all)",
      "Style (chat)",
      "Style (post)",

      // Common variations (for backward compatibility)
      "Bio",
      "Knowledge",
      "Topics",
      "Lore",
      "Adjectives",
      "Post Examples",
      "style",
      "Style",
      "style.all",
      "style.chat",
      "style.post",
    ]

    const allProperties = [...item.foundIn, ...item.shouldRemoveFrom, item.keepIn]
    const invalidProperties = allProperties.filter((prop) => !validProperties.includes(prop))

    if (invalidProperties.length > 0) {
      logger.warn(
        `[Remove Redundancy] Skipping redundancy item with invalid properties: ${invalidProperties.join(", ")}`,
      )
      return false
    }

    return true
  })

  return {
    redundantItems: validatedItems,
  }
}

// Remove identified redundancies from character file
function removeIdentifiedRedundancies(
  characterFile: CharacterFile,
  analysis: RedundancyAnalysis,
): CharacterFile {
  const cleaned: CharacterFile = {
    system: characterFile.system,
    bio: [...characterFile.bio],
    lore: [...characterFile.lore],
    knowledge: [...characterFile.knowledge],
    messageExamples: [...characterFile.messageExamples],
    postExamples: [...characterFile.postExamples],
    topics: [...characterFile.topics],
    style: {
      all: [...characterFile.style.all],
      chat: [...characterFile.style.chat],
      post: [...characterFile.style.post],
    },
    adjectives: [...characterFile.adjectives],
    postLengthConstraints: characterFile.postLengthConstraints,
    replyLengthConstraints: characterFile.replyLengthConstraints,
  }

  for (const redundantItem of analysis.redundantItems) {
    logger.info(
      `[Remove Redundancy] Removing "${redundantItem.content}" from ${redundantItem.shouldRemoveFrom.join(", ")}, keeping in ${redundantItem.keepIn}`,
    )

    // Remove from specified properties
    for (const propertyToRemoveFrom of redundantItem.shouldRemoveFrom) {
      removeFromProperty(cleaned, propertyToRemoveFrom, redundantItem.content)
    }
  }

  return cleaned
}

// Remove content from a specific property
function removeFromProperty(
  characterFile: CharacterFile,
  property: string,
  contentToRemove: string,
): void {
  const normalizedContent = contentToRemove.toLowerCase()

  // Normalize property name with comprehensive mapping
  const normalizedProperty = normalizePropertyName(property)

  if (!normalizedProperty) {
    logger.warn(`[Remove Redundancy] Unknown property: ${property}. Skipping removal.`)
    return
  }

  const originalLength = getPropertyLength(characterFile, normalizedProperty)

  try {
    switch (normalizedProperty) {
      case "bio":
        characterFile.bio = characterFile.bio.filter(
          (item) => !isContentSimilar(item, normalizedContent),
        )
        break

      case "knowledge":
        characterFile.knowledge = characterFile.knowledge.filter(
          (item) => !isContentSimilar(item, normalizedContent),
        )
        break

      case "topics":
        characterFile.topics = characterFile.topics.filter(
          (item) => !isContentSimilar(item, normalizedContent),
        )
        break

      case "lore":
        characterFile.lore = characterFile.lore.filter(
          (item) => !isContentSimilar(item, normalizedContent),
        )
        break

      case "adjectives":
        characterFile.adjectives = characterFile.adjectives.filter(
          (item) => !isContentSimilar(item, normalizedContent),
        )
        break

      case "style.all":
        characterFile.style.all = characterFile.style.all.filter(
          (item) => !isContentSimilar(item, normalizedContent),
        )
        break

      case "style.chat":
        characterFile.style.chat = characterFile.style.chat.filter(
          (item) => !isContentSimilar(item, normalizedContent),
        )
        break

      case "style.post":
        characterFile.style.post = characterFile.style.post.filter(
          (item) => !isContentSimilar(item, normalizedContent),
        )
        break

      case "postExamples":
        characterFile.postExamples = characterFile.postExamples.filter(
          (item) => !isContentSimilar(item, normalizedContent),
        )
        break

      // Handle generic "style" by removing from all style subcategories
      case "style":
        characterFile.style.all = characterFile.style.all.filter(
          (item) => !isContentSimilar(item, normalizedContent),
        )
        characterFile.style.chat = characterFile.style.chat.filter(
          (item) => !isContentSimilar(item, normalizedContent),
        )
        characterFile.style.post = characterFile.style.post.filter(
          (item) => !isContentSimilar(item, normalizedContent),
        )
        break

      default:
        logger.warn(`[Remove Redundancy] Unhandled property: ${normalizedProperty}`)
    }

    const newLength = getPropertyLength(characterFile, normalizedProperty)
    const removedCount = originalLength - newLength

    if (removedCount > 0) {
      logger.info(`[Remove Redundancy] Removed ${removedCount} items from ${property}`)
    } else {
      logger.info(`[Remove Redundancy] No matching items found to remove from ${property}`)
    }
  } catch (error) {
    logger.error(`[Remove Redundancy] Error removing from property ${property}:`, error)
  }
}

// Normalize property names to handle all variations
function normalizePropertyName(property: string): string | null {
  const propertyMap: Record<string, string> = {
    // Bio variations
    Bio: "bio",
    bio: "bio",

    // Knowledge variations
    Knowledge: "knowledge",
    knowledge: "knowledge",

    // Topics variations
    Topics: "topics",
    topics: "topics",

    // Lore variations
    Lore: "lore",
    lore: "lore",

    // Adjectives variations
    Adjectives: "adjectives",
    adjectives: "adjectives",

    // Style variations - specific subcategories
    "Style (all)": "style.all",
    "style.all": "style.all",
    "Style (chat)": "style.chat",
    "style.chat": "style.chat",
    "Style (post)": "style.post",
    "style.post": "style.post",

    // Generic style (will be handled specially)
    Style: "style",
    style: "style",

    // Post examples variations
    "Post Examples": "postExamples",
    postExamples: "postExamples",
    PostExamples: "postExamples",
  }

  return propertyMap[property] || null
}

// Get the length of a property for logging
function getPropertyLength(characterFile: CharacterFile, property: string): number {
  switch (property) {
    case "bio":
      return characterFile.bio.length
    case "knowledge":
      return characterFile.knowledge.length
    case "topics":
      return characterFile.topics.length
    case "lore":
      return characterFile.lore.length
    case "adjectives":
      return characterFile.adjectives.length
    case "style.all":
      return characterFile.style.all.length
    case "style.chat":
      return characterFile.style.chat.length
    case "style.post":
      return characterFile.style.post.length
    case "postExamples":
      return characterFile.postExamples.length
    case "style":
      return (
        characterFile.style.all.length +
        characterFile.style.chat.length +
        characterFile.style.post.length
      )
    default:
      return 0
  }
}

// Check if content is similar (for removal matching)
function isContentSimilar(item: string, targetContent: string): boolean {
  if (!item || !targetContent) return false

  const normalizedItem = item.toLowerCase().trim()
  const normalizedTarget = targetContent.toLowerCase().trim()

  // Exact match
  if (normalizedItem === normalizedTarget) return true

  // Check if one contains the other (for partial matches)
  if (normalizedItem.includes(normalizedTarget) || normalizedTarget.includes(normalizedItem)) {
    return true
  }

  // Extract key terms from both (filter out common words)
  const stopWords = new Set([
    "the",
    "a",
    "an",
    "and",
    "or",
    "but",
    "in",
    "on",
    "at",
    "to",
    "for",
    "of",
    "with",
    "by",
    "is",
    "are",
    "was",
    "were",
    "be",
    "been",
    "being",
    "have",
    "has",
    "had",
    "do",
    "does",
    "did",
    "will",
    "would",
    "could",
    "should",
    "may",
    "might",
    "can",
    "must",
    "shall",
    "about",
    "through",
    "during",
    "before",
    "after",
    "above",
    "below",
    "up",
    "down",
    "out",
    "off",
    "over",
    "under",
    "again",
    "further",
    "then",
    "once",
  ])

  const itemTerms = normalizedItem
    .split(/\s+/)
    .filter((term) => term.length > 2 && !stopWords.has(term))
    .map((term) => term.replace(/[^\w]/g, "")) // Remove punctuation
    .filter((term) => term.length > 2)

  const targetTerms = normalizedTarget
    .split(/\s+/)
    .filter((term) => term.length > 2 && !stopWords.has(term))
    .map((term) => term.replace(/[^\w]/g, "")) // Remove punctuation
    .filter((term) => term.length > 2)

  if (itemTerms.length === 0 || targetTerms.length === 0) return false

  // Check for substantial overlap (at least 60% of terms match)
  const matchingTerms = itemTerms.filter((term) =>
    targetTerms.some(
      (targetTerm) =>
        term.includes(targetTerm) ||
        targetTerm.includes(term) ||
        // Check for similar terms with edit distance
        calculateEditDistance(term, targetTerm) <=
          Math.max(1, Math.min(term.length, targetTerm.length) * 0.2),
    ),
  )

  const overlapRatio = matchingTerms.length / Math.max(itemTerms.length, targetTerms.length)
  return overlapRatio >= 0.6
}

// Calculate edit distance (Levenshtein distance) for similar term matching
function calculateEditDistance(str1: string, str2: string): number {
  const matrix = Array(str2.length + 1)
    .fill(null)
    .map(() => Array(str1.length + 1).fill(null))

  for (let i = 0; i <= str1.length; i++) {
    matrix[0][i] = i
  }

  for (let j = 0; j <= str2.length; j++) {
    matrix[j][0] = j
  }

  for (let j = 1; j <= str2.length; j++) {
    for (let i = 1; i <= str1.length; i++) {
      const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1
      matrix[j][i] = Math.min(
        matrix[j][i - 1] + 1, // deletion
        matrix[j - 1][i] + 1, // insertion
        matrix[j - 1][i - 1] + indicator, // substitution
      )
    }
  }

  return matrix[str2.length][str1.length]
}
