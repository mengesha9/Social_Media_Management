import { CharacterData, Post } from "../types"

export function isValidCharacterStructure(data: any): data is CharacterData {
  const validationSteps = {
    hasData: Boolean(data),
    isObject: typeof data === "object",
    hasName: typeof data?.name === "string",
    hasPlugins: Array.isArray(data?.plugins),
    hasClients: Array.isArray(data?.clients),
    hasModelProvider: typeof data?.modelProvider === "string",
    hasSettings: typeof data?.settings === "object",
    hasSecrets: typeof data?.settings?.secrets === "object",
    hasVoiceSettings: typeof data?.settings?.voice === "object",
    hasVoiceModel: typeof data?.settings?.voice?.model === "string",
    hasSystem: typeof data?.system === "string",
    hasBio: Array.isArray(data?.bio),
    hasLore: Array.isArray(data?.lore),
    hasMessageExamples: Array.isArray(data?.messageExamples),
    hasPostExamples: Array.isArray(data?.postExamples),
    hasAdjectives: Array.isArray(data?.adjectives),
    hasTopics: Array.isArray(data?.topics),
    hasStyle: typeof data?.style === "object",
    hasStyleAll: Array.isArray(data?.style?.all),
    hasStyleChat: Array.isArray(data?.style?.chat),
    hasStylePost: Array.isArray(data?.style?.post),
  }

  console.log("Character Validation Steps:", validationSteps)
  return Object.values(validationSteps).every(Boolean)
}

export function isValidPost(data: any): data is Post {
  const validationSteps = {
    hasContent: typeof data?.content === "string",
    hasTone: typeof data?.tone === "string",
    hasPurpose: typeof data?.purpose === "string",
    hasStyleTechniques: Array.isArray(data?.styleTechniques),
  }

  console.log("Post Validation Steps:", validationSteps)
  return Object.values(validationSteps).every(Boolean)
}

export function validateCharacter(data: any): CharacterData {
  if (!isValidCharacterStructure(data)) {
    console.error("Invalid character structure:", data)
    throw new Error("Invalid character structure")
  }
  return data
}

export function validatePost(data: any): Post {
  if (!isValidPost(data)) {
    console.error("Invalid post structure:", data)
    throw new Error("Invalid post structure")
  }
  return data
}
