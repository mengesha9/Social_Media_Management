import CHARACTER_BUILD_CONFIG, {
  CharacterFile,
  LLMProvider,
} from "../../data/CONFIG-character-build"
import callLLM from "../utils/callLLM"
import validateCharacterFile from "../utils/validateCharacterFile"
import { TrainingMetrics } from "./refineCharacter"

export default async function generateImprovements(
  characterFile: CharacterFile,
  metrics: TrainingMetrics,
  generatedPosts: string[],
  realPosts: string[],
  twitterName: string,
  model: LLMProvider,
  maxRetries: number = CHARACTER_BUILD_CONFIG.REFINEMENT_CONFIG
    .maxImprovementRetries
) {
  for (let retry = 0; retry <= maxRetries; retry++) {
    console.log(
      retry > 0
        ? `[WARNING] Retry ${retry}/${maxRetries} for improvements`
        : "Generating improvements..."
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
  
  CRITICAL: You MUST return a valid JSON object with the EXACT structure below. All arrays must be arrays of strings, not single strings. Do not include any style, other text, or other formatting
  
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

    const response = await callLLM(prompt, model, 10000)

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
