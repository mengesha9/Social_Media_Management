import { EvaluationData } from "./createCharacter"

const isValidCharacterStructure = (data: unknown): data is EvaluationData => {
  const validationSteps = {
    hasData: Boolean(data),
    isObject: typeof data === "object",
    hasName: typeof (data as EvaluationData)?.name === "string",
    hasBio: Array.isArray((data as EvaluationData)?.bio),
    hasLore: Array.isArray((data as EvaluationData)?.lore),
    hasPostExamples: Array.isArray((data as EvaluationData)?.postExamples),
    hasMessageExamples: Array.isArray(
      (data as EvaluationData)?.messageExamples
    ),
    hasAdjectives: Array.isArray((data as EvaluationData)?.adjectives),
    hasKnowledge: Array.isArray((data as EvaluationData)?.knowledge),
    hasTopics: Array.isArray((data as EvaluationData)?.topics),
    hasStyleAll: Array.isArray((data as EvaluationData)?.generalStyle),
    hasStyleChat: Array.isArray((data as EvaluationData)?.chatStyle),
    hasStylePost: Array.isArray((data as EvaluationData)?.postStyle),
    hasModelProvider:
      typeof (data as EvaluationData)?.modelProvider === "string",
  }

  console.log("Character Validation Steps:", validationSteps)
  return Object.values(validationSteps).every(Boolean)
}

export const validateCharacter = (data: unknown): EvaluationData => {
  if (!isValidCharacterStructure(data)) {
    console.error("Invalid character structure:", data)
    throw new Error("Invalid character structure")
  }
  return data
}
