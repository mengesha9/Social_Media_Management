import { CharacterData, Post } from "../types"

export function isValidCharacterStructure(
  data: unknown
): data is CharacterData {
  if (!data || typeof data !== "object") {
    return false
  }

  const obj = data as Record<string, unknown>
  const settings = obj.settings as Record<string, unknown> | undefined
  const voice = settings?.voice as Record<string, unknown> | undefined
  const style = obj.style as Record<string, unknown> | undefined

  const validationSteps = {
    hasData: Boolean(data),
    isObject: typeof data === "object",
    hasName: typeof obj.name === "string",
    hasPlugins: Array.isArray(obj.plugins),
    hasClients: Array.isArray(obj.clients),
    hasModelProvider: typeof obj.modelProvider === "string",
    hasSettings: typeof settings === "object",
    hasSecrets: typeof settings?.secrets === "object",
    hasVoiceSettings: typeof voice === "object",
    hasVoiceModel: typeof voice?.model === "string",
    hasSystem: typeof obj.system === "string",
    hasBio: Array.isArray(obj.bio),
    hasLore: Array.isArray(obj.lore),
    hasMessageExamples: Array.isArray(obj.messageExamples),
    hasPostExamples: Array.isArray(obj.postExamples),
    hasAdjectives: Array.isArray(obj.adjectives),
    hasTopics: Array.isArray(obj.topics),
    hasStyle: typeof style === "object",
    hasStyleAll: Array.isArray(style?.all),
    hasStyleChat: Array.isArray(style?.chat),
    hasStylePost: Array.isArray(style?.post),
  }

  console.log("Character Validation Steps:", validationSteps)
  return Object.values(validationSteps).every(Boolean)
}

export function isValidPost(data: unknown): data is Post {
  if (!data || typeof data !== "object") {
    return false
  }

  const obj = data as Record<string, unknown>

  const validationSteps = {
    hasContent: typeof obj.content === "string",
    hasTone: typeof obj.tone === "string",
    hasPurpose: typeof obj.purpose === "string",
    hasStyleTechniques: Array.isArray(obj.styleTechniques),
  }

  console.log("Post Validation Steps:", validationSteps)
  return Object.values(validationSteps).every(Boolean)
}

export function validateCharacter(data: unknown): CharacterData {
  if (!isValidCharacterStructure(data)) {
    console.error("Invalid character structure:", data)
    throw new Error("Invalid character structure")
  }
  return data
}

export function validatePost(data: unknown): Post {
  if (!isValidPost(data)) {
    console.error("Invalid post structure:", data)
    throw new Error("Invalid post structure")
  }
  return data
}
