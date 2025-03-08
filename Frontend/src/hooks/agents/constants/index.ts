import { Model } from "../enums"
import { BuildSchema } from "../types"

export const HeaderInfo = {
  SOCIAL: {
    title: "Autofill from X (formerly Twitter)",
    subtitle: "Enter your twitter account details to autofill key fields.",
  },
  CLONING: {
    title: "Cloning",
    subtitle:
      "Provide the URL of the website you want to mimic in style and content",
  },
  PROFILE: {
    title: "Agent profile",
    subtitle: "Build profile to personalize your agent",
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
      "Review and provide feedback on the generated posts to ensure they meet your requirements",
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
      "In the process of generating post using the agent's provided characteristics.",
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
  model: Model.CLAUDE_3_SONNET,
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
  model: Model.CLAUDE_3_SONNET,
  suggestedReplies: false,
  postRange: {
    min: 20,
    max: 80,
  },
} as BuildSchema
