import { AgentBuildFormData } from "@/context/build/agent-build-provider"
import { EvaluationData } from "./evaluation/createCharacter"

export const createEvaluationData = async (
  formData: AgentBuildFormData
): Promise<EvaluationData> => {
  const evaluationData = {
    name: formData.name,
    modelProvider: formData.modelProvider,
    bio: formData.bio,
    lore: formData.lore,
    messageExamples: formData.messageExamples,
    postExamples: formData.postExamples,
    adjectives: formData.adjectives,
    knowledge: formData.knowledge,
    topics: formData.topics,
    generalStyle: formData.generalStyle,
    chatStyle: formData.chatStyle,
    postStyle: formData.postStyle,
  }

  return evaluationData
}
