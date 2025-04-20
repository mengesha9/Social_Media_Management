import { AgentBuildFormData } from "@/context/build/agent-build-provider"
import { EvaluationData } from "./evaluation/createCharacter"

export const createEvaluationData = async (
  formData: AgentBuildFormData
): Promise<EvaluationData> => {
  const evaluationData = {
    name: formData.name,
    bio: formData.bio,
    adjectives: formData.adjectives,
    systemPrompt: formData.systemPrompt,
    postExamples: formData.postExamples,
    messageExamples: formData.messageExamples,
    knowledge: formData.knowledge,
    lore: formData.lore,
    topics: formData.topics,
    generalStyle: formData.generalStyle,
    chatStyle: formData.chatStyle,
    postStyle: formData.postStyle,
    modelProvider: formData.modelProvider,
  }

  return evaluationData
}
