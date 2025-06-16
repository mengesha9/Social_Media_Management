import Together from "together-ai"
import CHARACTER_BUILD_CONFIG, {
  CharacterFile,
} from "../../data/CONFIG-character-build"

import { RefinementConfig } from "../../data/CONFIG-character-build"
import calculateCosineSimilarity from "../utils/calculateCosineSimilarity"
import getTextEmbeddings from "../utils/getTextEmbeddings"

const togetherKey = process.env.TOGETHER_API_KEY
if (!togetherKey) {
  throw new Error("TOGETHER_API_KEY is not set")
}
const client = new Together({
  apiKey: togetherKey,
})

export default async function detectAndRemoveRedundancy(
  characterFile: CharacterFile,
  embeddingCache: Map<string, number[]> = new Map(),
  config: RefinementConfig = CHARACTER_BUILD_CONFIG.REFINEMENT_CONFIG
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

async function removeRedundantEntries(
  entries: string[],
  config: RefinementConfig,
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

function removeDuplicateStrings(strings: string[]): string[] {
  return [...new Set(strings.map((s) => s.toLowerCase()))].map(
    (s) => strings.find((orig) => orig.toLowerCase() === s) || s
  )
}
