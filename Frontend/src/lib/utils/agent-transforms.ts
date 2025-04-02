import { CharacterSchema, AgentState, Model } from "../types/agent"

export const characterSchemaToAgentState = (
  values: CharacterSchema,
  mode: "build" | "edit"
): AgentState => {
  return {
    buildStep: 0,
    mode,
    authData: {
      isComplete: true,
      data: {
        username: String(values.settings.secrets.TWITTER_USERNAME || ""),
        password: String(values.settings.secrets.TWITTER_PASSWORD || ""),
        email: String(values.settings.secrets.TWITTER_EMAIL || ""),
      },
    },
    backgroundData: {
      isComplete: true,
      data: {
        linkedIn: "",
        website: "",
      },
    },
    profileData: {
      isComplete: true,
      data: {
        name: values.name,
        bio: values.bio,
        system: values.system,
        lore: values.lore,
        postExamples: values.postExamples,
      },
    },
    voiceData: {
      isComplete: true,
      data: {
        adjectives: values.adjectives,
        knowledge: [],
        topics: values.topics,
        style: values.style.all,
        template: false,
        terms: false,
      },
    },
    advanceData: {
      isComplete: true,
      data: {
        model: values.settings.voice.model as Model,
        suggestedReplies: false,
        postRange: {
          min: parseInt(
            String(values.settings.secrets.POST_INTERVAL_MIN || "60")
          ),
          max: parseInt(
            String(values.settings.secrets.POST_INTERVAL_MAX || "120")
          ),
        },
      },
    },
  }
}

export const agentStateToCharacterSchema = (
  values: AgentState
): CharacterSchema => {
  return {
    name: values.profileData?.data?.name || "",
    plugins: [],
    clients: ["twitter"],
    modelProvider: "together",
    settings: {
      secrets: {
        TWITTER_USERNAME: values.authData?.data?.username || "",
        TWITTER_PASSWORD: values.authData?.data?.password || "",
        TWITTER_EMAIL: values.authData?.data?.email || "",
        POST_INTERVAL_MIN:
          values.advanceData?.data?.postRange?.min?.toString() || "60",
        POST_INTERVAL_MAX:
          values.advanceData?.data?.postRange?.max?.toString() || "120",
      },
      voice: {
        model:
          values.advanceData?.data?.model ||
          "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo-128K",
      },
    },
    system: values.profileData?.data?.system || "",
    bio: values.profileData?.data?.bio || [],
    lore: values.profileData?.data?.lore || [],
    messageExamples: [],
    postExamples: values.profileData?.data?.postExamples || [],
    adjectives: values.voiceData?.data?.adjectives || [],
    topics: values.voiceData?.data?.topics || [],
    style: {
      all: values.voiceData?.data?.style || [],
      chat: [],
      post: [],
    },
  }
}
