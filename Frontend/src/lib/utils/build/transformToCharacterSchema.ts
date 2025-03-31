import { AgentBuildSchema } from "@/context/agent-build-provider"

export interface AgentDataStructure {
  adjectives: string[]
  bio: string[]
  clients: string[]
  knowledge: string[]
  linkedIn: string
  lore: string[]
  messageExamples: Array<
    Array<{ user: string; content: string | { text: string } }>
  >
  modelProvider: string
  name: string
  plugins: Record<string, unknown>[]
  postExamples: string[]
  settings: {
    model: string
    POST_INTERVAL_MAX: string
    POST_INTERVAL_MIN: string
    TWITTER_EMAIL: string
    TWITTER_PASSWORD: string
    TWITTER_USERNAME: string
  }
  style: {
    all: string[]
    chat: string[]
    post: string[]
  }
  system: string
  topics: string[]
  website: string
}

// Helper function to transform message examples from { role, content } to { user, content }
export function transformMessageExamples(
  messageExamples: Array<
    Array<{
      role?: string
      user?: string
      content: string | { text: string }
    }>
  >
): { user: string; content: string | { text: string } }[][] {
  if (!messageExamples || !Array.isArray(messageExamples)) {
    return []
  }

  return messageExamples.map((conversation) =>
    conversation.map((message) => ({
      user: message.role || message.user || "community_member",
      content: message.content,
    }))
  )
}

export default function transformToCharacterSchema(
  values: AgentBuildSchema
): AgentDataStructure {
  return {
    adjectives: values.adjectives,
    bio: values.bio,
    clients: ["twitter"],
    knowledge: values.knowledge,
    linkedIn: values.linkedInURL || "",
    lore: values.lore,
    messageExamples: [],
    modelProvider: "together",
    name: values.name,
    plugins: [],
    postExamples: values.postExamples,
    settings: {
      model: values.model,
      POST_INTERVAL_MAX: values.postRange.max.toString(),
      POST_INTERVAL_MIN: values.postRange.min.toString(),
      TWITTER_EMAIL: values.email,
      TWITTER_PASSWORD: values.password,
      TWITTER_USERNAME: values.username,
    },
    style: {
      all: values.style,
      chat: [],
      post: [],
    },
    system: values.system,
    topics: values.topics,
    website: values.websiteURL || "",
  }
}
