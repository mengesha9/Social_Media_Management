import { Model } from "../enums"
import { BuildSchema } from "../types"

export const HeaderInfo = {
  SOCIAL: {
    title: "Autofill from X (formerly Twitter)",
    subtitle: "Enter your twitter account details to autofill key fields",
  },
  CLONING: {
    title: "Mirror Competitors",
    subtitle:
      "Provide the names of your top competitors, and we'll mimick their style and tone",
  },
  PROFILE: {
    title: "Agent profile",
    subtitle: "Core details about your agent",
  },
  VOICE: {
    title: "Define voice",
    subtitle: "Tell us how you want your agent to interact with users",
  },
  ADVANCED: {
    title: "Advanced settings",
    subtitle: "Set preference for performance",
  },
  EVALUATION: {
    title: "Evaluate Generated Posts",
    subtitle:
      "Review and provide feedback on the following posts to ensure they match your brand",
  },
  SUBSCRIPTION: {
    title: "Subscription selection",
    subtitle: "Select a monthly or hourly plan",
  },
  PAYMENT: {
    title: "Payment process",
    subtitle: "Enter your details and complete the purchase",
  },
  COMPLETE: {
    title: "Payment successful",
    subtitle: "Your purchase is complete",
  },
}

export const LoadingSteps = {
  PREPARING_CHARACTER: {
    title: "Preparing Character",
    description: "In the process of preparing agent character",
  },
  GENERATING_POSTS: {
    title: "Generating Posts",
    description:
      "We are creating your agent. Once ready, use our evaluation framework to ensure it performs as expected.",
  },
}

export const templateData = {
  username: "",
  password: "",
  email: "",
  scrape: false,
  competitors: [],
  websites: [],
  name: "",
  bio: [],
  system: "",
  lore: [],
  postExamples: [],
  messageExamples: [],
  adjectives: [],
  knowledge: [],
  topics: [],
  styleAll: [],
  stylePost: [],
  styleChat: [],
  template: false,
  terms: true,
  model: Model.LLAMA_3_3_70B_INSTRUCT_TURBO,
  suggestedReplies: false,
  postRange: {
    min: 20,
    max: 80,
  },
} as BuildSchema

export const agentData = {
  username: "",
  password: "",
  email: "",
  scrape: false,
  competitors: [],
  websites: [],
  name: "",
  bio: [],
  system: "",
  lore: [],
  postExamples: [],
  messageExamples: [],
  adjectives: [],
  knowledge: [],
  topics: [],
  styleAll: [],
  stylePost: [],
  styleChat: [],
  template: false,
  terms: true,
  model: Model.LLAMA_3_3_70B_INSTRUCT_TURBO,
  suggestedReplies: false,
  postRange: {
    min: 20,
    max: 80,
  },
} as BuildSchema
