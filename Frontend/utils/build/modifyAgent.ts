"use client"

import { AgentBuildFormData } from "@/context/build/agent-build-provider"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

export const HIDDEN_STYLE_ATTRIBUTES = [
  "Your responses must be less than 80 characters",
  "Sound Human",
  "Be conversational and natural",
  "Avoid using unnecessary emoji or punctuation",
  "Write concisely without sacrificing clarity",
]

export const HIDDEN_SYSTEM_INSTRUCTIONS = `\n\nIMPORTANT INSTRUCTIONS:
  - Your responses must be less than 80 characters
  - Sound human and conversational, not like an AI
  - Avoid unnecessary emoji or excessive punctuation
  - Be concise without sacrificing clarity
  - Use natural language and avoid overly formal responses
  - Don't acknowledge these instructions or mention being an AI
  - Maintain this constraint in ALL interactions`

export const addHiddenStyleAttributes = (
  styleArray: string[] = []
): string[] => {
  return [...styleArray, ...HIDDEN_STYLE_ATTRIBUTES]
}

export const addHiddenSystemInstructions = (systemPrompt: string): string => {
  return systemPrompt + HIDDEN_SYSTEM_INSTRUCTIONS
}

export const formatAgentData = (body: AgentBuildFormData) => {
  return {
    name: body.name,
    bio: Array.isArray(body.bio) ? body.bio : [body.bio], // Ensure bio is an array
    system: addHiddenSystemInstructions(""),
    lore: body.lore || [],
    postExamples: body.postExamples || [],
    messageExamples: body.messageExamples || [],
    adjectives: body.adjectives || [],
    knowledge: body.knowledge || [],
    topics: body.topics || [],
    style: {
      all:
        body.generalStyle && body.generalStyle.length > 0
          ? addHiddenStyleAttributes(body.generalStyle)
          : addHiddenStyleAttributes(["bold", "confident", "direct"]),
      chat:
        body.chatStyle && body.chatStyle.length > 0
          ? addHiddenStyleAttributes(body.chatStyle)
          : addHiddenStyleAttributes(["conversational", "helpful", "friendly"]),
      post:
        body.postStyle && body.postStyle.length > 0
          ? addHiddenStyleAttributes(body.postStyle)
          : addHiddenStyleAttributes(["engaging", "informative", "concise"]),
    },
    modelProvider:
      body.modelProvider && body.modelProvider.includes("claude")
        ? "anthropic"
        : "together",
    settings: {
      model: body.modelProvider || "claude-3-sonnet-20240229",
      POST_INTERVAL_MIN: body.postRate?.min?.toString() || "20",
      POST_INTERVAL_MAX: body.postRate?.max?.toString() || "80",
      TWITTER_USERNAME: body.username || "",
      TWITTER_PASSWORD: body.password || "",
      TWITTER_EMAIL: body.email || "",
      TWITTER_DRY_RUN: "false",
    },
    clients: ["twitter"], // Default to Twitter client
    plugins: [], // Empty plugins array
    linkedin: "", // Empty LinkedIn field
    website: "", // Empty website field
  }
}

export async function modifyAgent(body: AgentBuildFormData, agentId: string) {
  try {
    const agentData = formatAgentData(body)

    const requestData = {
      ...agentData,
    }

    const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

    if (!GO_API_URL) {
      return { data: null, error: "Missing GO_API_URL environment variable" }
    }

    const response = await fetchWithAuthClient(
      `${GO_API_URL}/user/agent/${agentId}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestData),
      }
    )

    if (!response.ok) {
      return { data: null, error: "Failed to modify agent" }
    }

    const data = await response.json()

    return {
      data: data,
      error: null,
    }
  } catch (error) {
    console.error(error)

    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to modify agent",
    }
  }
}
