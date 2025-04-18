import { EvaluationPost } from "@/types/agent"

const isValidPost = (data: unknown): data is EvaluationPost => {
  const validationSteps = {
    hasContent: typeof (data as EvaluationPost)?.content === "string",
    hasTone: typeof (data as EvaluationPost)?.tone === "string",
    hasPurpose: typeof (data as EvaluationPost)?.purpose === "string",
    hasStyleTechniques: Array.isArray(
      (data as EvaluationPost)?.styleTechniques
    ),
  }

  return Object.values(validationSteps).every(Boolean)
}

export const validatePost = (data: unknown): EvaluationPost => {
  if (!isValidPost(data)) {
    throw new Error("Invalid post structure")
  }
  return data
}
