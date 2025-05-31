import {
  AgentBuildFormData,
  EvaluationData,
} from "@/context/build/agent-build-provider"
import { FullAgentInfo, MessageExample } from "@/types/agent"

export const convertAgentToFormData = (agent: FullAgentInfo) => {
  // return {
  //   name: agent.name,
  //   modelProvider: agent.modelProvider,
  //   email: agent.auth.twitter!.email,
  //   username: agent.auth.twitter!.username,
  //   password: agent.auth.twitter!.password,
  //   postRate: {
  //     min: 1,
  //     max: 10,
  //   },
  //   twitterAccounts: agent.backgroundData.twitterAccounts,
  //   websites: agent.backgroundData.websites,
  //   adjectives: agent.character.adjectives,
  //   bio: agent.character.bio,
  //   systemPrompt: agent.character.systemPrompt,
  //   knowledge: agent.character.knowledge,
  //   lore: agent.character.lore,
  //   generalStyle: agent.character.generalStyle,
  //   chatStyle: agent.character.chatStyle,
  //   postStyle: agent.character.postStyle,
  //   topics: agent.character.topics,
  //   postExamples: agent.character.postExamples,
  //   messageExamples: agent.character.messageExamples as MessageExample[],
  // } satisfies AgentBuildFormData
  return agent
}

export const convertEvaluationCharacterToFormData = (
  formData: AgentBuildFormData,
  character: EvaluationData
) => {
  return {
    ...formData,
    ...character,
  } satisfies AgentBuildFormData
}
