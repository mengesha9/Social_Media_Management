import getPublicUrl from "../getPublicUrl"

export const LOCAL = {
  AGENT_STATE: "agentState",
  AGENT_SETUP: "agentSetup",
}

export type AgentStatus = {
  active: boolean
  lastActive: Date
  healthCheck: Date
  platformStatus: Record<string, boolean>
  runningState: "running" | "stopped" | "error" | "disabled"
  lastError?: string
  platforms: string[]
}

export type Agent = {
  id: string
  label: string
  name: string
  status: AgentStatus
  description: string
}

export type FetchedAgent = {
  id: string
  name: string
  label: string
  status: AgentStatus
  description: string
  agentId: string
  topics?: string[]
  adjectives?: string[]
  style?: {
    all: string[]
    chat: string[]
    post: string[]
  }
  modelProvider?: string
  settings?: {
    model: string
    TWITTER_USERNAME: string
    TWITTER_PASSWORD: string
    TWITTER_EMAIL: string
    POST_INTERVAL_MIN: string
    POST_INTERVAL_MAX: string
  }
  bio?: string[]
  lore?: string[]
  knowledge?: string[]
  messageExamples?: string[]
  postExamples?: string[]
  linkedIn?: string
  website?: string
  system?: string
  character?: {
    authData: {
      isComplete: boolean
    }
  }
}

export const DEFAULT_AGENT: FetchedAgent = {
  id: "a1b2c3d4e5f6g7h8",
  label: "Content Curator",
  name: "CurateBot",
  status: {
    active: true,
    lastActive: new Date(),
    healthCheck: new Date(),
    platformStatus: {},
    runningState: "running",
    platforms: ["twitter"],
  },
  description:
    "CurateBot schedules and posts curated content from various sources to keep the audience engaged.",
  agentId: "a1b2c3d4e5f6g7h8",
}

export type AgentType = {
  id: string
  type: string
  title: string
  description: string
  image: string
  features: {
    title: string
    description: string
  }[]
}

export const AVAILABLE_AGENTS: AgentType[] = [
  {
    id: "AGNT123456",
    type: "x",
    title: "X Agent",
    description:
      "Template name is an AI agent that conducts in-depth account research and transforms it into actionable account plans. It empowers sales teams by eliminating hours of manual research and enables leadership teams to segment accounts effectively with structured data.",
    image: `${getPublicUrl()}/branding/external/X-white.svg`,
    features: [
      {
        title: "Manages live chat interactions",
        description:
          "It can help take over live chat duties, ensuring your customers receive immediate and thoughtful responses.",
      },
      {
        title: "Manages live chat interactions",
        description:
          "It can help take over live chat duties, ensuring your customers receive immediate and thoughtful responses.",
      },
      {
        title: "Manages live chat interactions",
        description:
          "It can help take over live chat duties, ensuring your customers receive immediate and thoughtful responses.",
      },
      {
        title: "Manages live chat interactions",
        description:
          "It can help take over live chat duties, ensuring your customers receive immediate and thoughtful responses.",
      },
    ],
  },
  {
    id: "AGNT123457",
    type: "instagram",
    title: "Instagram Agent",
    description:
      "Instagram Agent is an AI agent that conducts in-depth account research and transforms it into actionable account plans. It empowers sales teams by eliminating hours of manual research and enables leadership teams to segment accounts effectively with structured data.",
    image: "/branding/external/X-white.svg",
    features: [
      {
        title: "Manages live chat interactions",
        description:
          "It can help take over live chat duties, ensuring your customers receive immediate and thoughtful responses.",
      },
      {
        title: "Manages live chat interactions",
        description:
          "It can help take over live chat duties, ensuring your customers receive immediate and thoughtful responses.",
      },
      {
        title: "Manages live chat interactions",
        description:
          "It can help take over live chat duties, ensuring your customers receive immediate and thoughtful responses.",
      },
      {
        title: "Manages live chat interactions",
        description:
          "It can help take over live chat duties, ensuring your customers receive immediate and thoughtful responses.",
      },
    ],
  },
]

export const AGENTS: Agent[] = [
  {
    id: "a1b2c3d4e5f6g7h8",
    label: "Content Curator",
    name: "CurateBot",
    status: {
      active: true,
      lastActive: new Date(),
      healthCheck: new Date(),
      platformStatus: {},
      runningState: "running",
      platforms: ["twitter"],
    },
    description:
      "CurateBot schedules and posts curated content from various sources to keep the audience engaged.",
  },
  {
    id: "i9j0k1l2m3n4o5p6",
    name: "ReplyMaster",
    label: "Engagement Specialist",
    status: {
      active: false,
      lastActive: new Date(),
      healthCheck: new Date(),
      platformStatus: {},
      runningState: "disabled",
      platforms: ["twitter"],
    },
    description:
      "ReplyMaster automatically replies to user comments and messages, ensuring prompt engagement.",
  },
  {
    id: "q7r8s9t0u1v2w3x4",
    name: "TrendTracker",
    label: "Trend Analyzer",
    status: {
      active: true,
      lastActive: new Date(),
      healthCheck: new Date(),
      platformStatus: {},
      runningState: "running",
      platforms: ["twitter"],
    },
    description:
      "TrendTracker monitors trending topics and hashtags to help the company stay relevant in conversations.",
  },
  {
    id: "y5z6a7b8c9d0e1f2",
    name: "PromoPusher",
    label: "Promotion Manager",
    status: {
      active: true,
      lastActive: new Date(),
      healthCheck: new Date(),
      platformStatus: {},
      runningState: "running",
      platforms: ["twitter"],
    },
    description:
      "PromoPusher manages promotional campaigns by posting offers and discounts at optimal times.",
  },
  {
    id: "g3h4i5j6k7l8m9n0",
    name: "FeedbackCollector",
    label: "Feedback Bot",
    status: {
      active: true,
      lastActive: new Date(),
      healthCheck: new Date(),
      platformStatus: {},
      runningState: "running",
      platforms: ["twitter"],
    },
    description:
      "FeedbackCollector gathers user feedback through polls and surveys to improve customer satisfaction.",
  },
  {
    id: "o1p2q3r4s5t6u7v8",
    name: "InsightBot",
    label: "Analytics Reporter",
    status: {
      active: false,
      lastActive: new Date(),
      healthCheck: new Date(),
      platformStatus: {},
      runningState: "disabled",
      platforms: ["twitter"],
    },
    description:
      "InsightBot analyzes social media metrics and provides reports on engagement and reach.",
  },
  {
    id: "p9q8r7s6t5u4v3w2",
    name: "AdOptimizer",
    label: "Ad Specialist",
    status: {
      active: true,
      lastActive: new Date(),
      healthCheck: new Date(),
      platformStatus: {},
      runningState: "running",
      platforms: ["twitter"],
    },
    description:
      "AdOptimizer fine-tunes ad campaigns to maximize reach and minimize costs, ensuring effective advertising.",
  },
  {
    id: "x1y2z3a4b5c6d7e8",
    name: "ChatBot",
    label: "Customer Support",
    status: {
      active: true,
      lastActive: new Date(),
      healthCheck: new Date(),
      platformStatus: {},
      runningState: "running",
      platforms: ["twitter"],
    },
    description:
      "ChatBot provides 24/7 customer support by answering frequently asked questions and resolving common issues.",
  },
  {
    id: "f9g8h7i6j5k4l3m2",
    name: "LeadGenie",
    label: "Lead Generator",
    status: {
      active: true,
      lastActive: new Date(),
      healthCheck: new Date(),
      platformStatus: {},
      runningState: "running",
      platforms: ["twitter"],
    },
    description:
      "LeadGenie identifies and captures potential leads through targeted campaigns and personalized outreach.",
  },
]
