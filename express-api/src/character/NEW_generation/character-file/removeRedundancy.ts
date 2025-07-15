import { CharacterFile } from "./initial/createInitialCharacterFile"
import callLLM from "@squib/llm"
import z from "zod"
import CHARACTER_GEN_CONFIG from "../character-gen-config"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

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
  console.log("[Remove Redundancy] Starting redundancy analysis and removal")

  // Step 1: Identify redundancies using LLM analysis
  const redundancyAnalysis = await analyzeRedundancies(characterFile)

  if (redundancyAnalysis.redundantItems.length === 0) {
    console.log("[Remove Redundancy] No redundancies found")
    return characterFile
  }

  console.log(
    `[Remove Redundancy] Found ${redundancyAnalysis.redundantItems.length} redundant items to clean up`,
  )

  // Step 2: Remove redundancies based on analysis
  const cleanedCharacterFile = removeIdentifiedRedundancies(characterFile, redundancyAnalysis)

  console.log("[Remove Redundancy] Redundancy removal completed")
  return cleanedCharacterFile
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
${characterFile.postExamples.map((item, i) => `${i + 1}. ${item}`).join("\n")}

Find redundant content that appears across multiple properties. For each redundancy:
1. Identify the core concept/information
2. List all properties where it appears
3. Determine the most appropriate property based on the hierarchy
4. Specify which properties to remove it from

Return a JSON object with the following structure:
{
  "redundantItems": [
    {
      "content": "description of redundant content",
      "foundIn": ["property1", "property2"],
      "shouldRemoveFrom": ["property2"],
      "keepIn": "property1",
      "reasoning": "explanation"
    }
  ]
}

Focus on significant redundancies, not minor word overlaps. Only include items that appear substantially in multiple properties. Do not include any explanation or any other text in your response. Only return the JSON object.`

  try {
    const response = await callLLM<RedundancyAnalysis>(prompt, {
      apiKey: ANTHROPIC_CHAR_KEY,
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
    console.error("[Remove Redundancy] Error analyzing redundancies:", error)
    return { redundantItems: [] }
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
  }

  for (const redundantItem of analysis.redundantItems) {
    console.log(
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
  
  // Map display names to actual property names
  const propertyMap: Record<string, string> = {
    "Bio": "bio",
    "bio": "bio",
    "Knowledge": "knowledge", 
    "knowledge": "knowledge",
    "Topics": "topics",
    "topics": "topics",
    "Lore": "lore",
    "lore": "lore",
    "Adjectives": "adjectives",
    "adjectives": "adjectives",
    "Style (all)": "style.all",
    "style.all": "style.all",
    "Style (chat)": "style.chat", 
    "style.chat": "style.chat",
    "Style (post)": "style.post",
    "style.post": "style.post",
    "Post Examples": "postExamples",
    "postExamples": "postExamples"
  }
  
  // Get the normalized property name
  const normalizedProperty = propertyMap[property] || property.toLowerCase()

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

    default:
      console.warn(`[Remove Redundancy] Unknown property: ${property} (normalized: ${normalizedProperty})`)
  }
}

// Check if content is similar (for removal matching)
function isContentSimilar(item: string, targetContent: string): boolean {
  const normalizedItem = item.toLowerCase()
  const normalizedTarget = targetContent.toLowerCase()

  // Extract key terms from both
  const itemTerms = normalizedItem.split(/\s+/).filter((term) => term.length > 2)
  const targetTerms = normalizedTarget.split(/\s+/).filter((term) => term.length > 2)

  // Check for substantial overlap (at least 70% of terms match)
  const matchingTerms = itemTerms.filter((term) =>
    targetTerms.some((targetTerm) => term.includes(targetTerm) || targetTerm.includes(term)),
  )

  const overlapRatio = matchingTerms.length / Math.max(itemTerms.length, targetTerms.length)
  return overlapRatio >= 0.7
}

// Helper function for LLM calls with retry logic
