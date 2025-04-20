import { EvaluationData } from "@/context/build/agent-build-provider"

const isValidCharacterStructure = (data: unknown): data is EvaluationData => {
  const validationSteps = {
    hasData: Boolean(data),
    isObject: typeof data === "object",
    hasName: typeof (data as EvaluationData)?.name === "string",
    hasBio: Array.isArray((data as EvaluationData)?.bio),
    hasAdjectives: Array.isArray((data as EvaluationData)?.adjectives),
    hasSystemPrompt: typeof (data as EvaluationData)?.systemPrompt === "string",
    hasPostExamples: Array.isArray((data as EvaluationData)?.postExamples),
    hasMessageExamples: Array.isArray(
      (data as EvaluationData)?.messageExamples
    ),
    hasKnowledge: Array.isArray((data as EvaluationData)?.knowledge),
    hasLore: Array.isArray((data as EvaluationData)?.lore),
    hasTopics: Array.isArray((data as EvaluationData)?.topics),
    hasGeneralStyle: Array.isArray((data as EvaluationData)?.generalStyle),
    hasChatStyle: Array.isArray((data as EvaluationData)?.chatStyle),
    hasPostStyle: Array.isArray((data as EvaluationData)?.postStyle),
    hasModelProvider:
      typeof (data as EvaluationData)?.modelProvider === "string",
  }

  return Object.values(validationSteps).every(Boolean)
}

export const validateCharacter = (data: unknown): EvaluationData => {
  if (!isValidCharacterStructure(data)) {
    throw new Error("Invalid character structure")
  }
  return data
}
