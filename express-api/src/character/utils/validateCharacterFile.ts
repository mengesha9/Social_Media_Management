import { CharacterFile } from "../../data/CONFIG-character-build"
import logger from "@squib/logger"

export default function validateCharacterFile(
  characterFile: any,
  originalFile: CharacterFile
) {
  logger.info("🔍 Validating character file structure...")

  // Ensure we have a valid object
  if (!characterFile || typeof characterFile !== "object") {
    logger.warn("⚠️ Invalid character file object, using original")
    return originalFile
  }

  const validatedFile: CharacterFile = {
    system: "",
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
    logger.warn("⚠️ Validated file has insufficient data, using original")
    return originalFile
  }

  logger.info("✅ Character file validation successful")
  return validatedFile
}
