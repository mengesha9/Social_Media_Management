import { z } from "zod"

// Export these schemas so they can be used elsewhere
export const modelSchema = z.enum([
  "claude-3-opus-20240229",
  "claude-3-sonnet-20240229",
])

// Platform-specific settings schema
export const platformSettingsSchema = z.object({
  username: z.string().optional(),
  password: z.string().optional(),
  email: z.string().optional(),
})

const stepDataSchema = z.object({
  data: z.record(z.any()),
  isComplete: z.boolean(),
})

const characterSettingsSchema = z.object({
  model: z.string(),
  POST_INTERVAL_MAX: z.string(),
  POST_INTERVAL_MIN: z.string(),
  TWITTER_EMAIL: z.string(),
  TWITTER_PASSWORD: z.string(),
  TWITTER_USERNAME: z.string(),
})

const characterStyleSchema = z.object({
  all: z.array(z.string()),
  chat: z.array(z.string()),
  post: z.array(z.string()),
})

const contentSchema = z.object({
  text: z.string(),
  action: z.string().optional(),
  source: z.string().optional(),
  url: z.string().optional(),
  inReplyTo: z.string().optional(),
  attachments: z.array(z.any()).optional(),
  additionalProperties: z.record(z.any()).optional(),
})

const messageExampleSchema = z.object({
  role: z.string(),
  content: contentSchema,
})

const characterDataSchema = z.object({
  adjectives: z.array(z.string()),
  bio: z.array(z.string()),
  clients: z.array(z.string()),
  knowledge: z.array(z.string()),
  linkedIn: z.string(),
  lore: z.array(z.string()),
  messageExamples: z.array(z.array(messageExampleSchema)),
  modelProvider: z.string(),
  name: z.string(),
  plugins: z.array(z.any()),
  postExamples: z.array(z.string()),
  settings: characterSettingsSchema,
  style: characterStyleSchema,
  system: z.string(),
  topics: z.array(z.string()),
  website: z.string(),
})

// Complete agent configuration schema for API
export const agentApiSchema = z.object({
  buildStep: z.number(),
  authData: stepDataSchema,
  backgroundData: stepDataSchema,
  profileData: stepDataSchema,
  voiceData: stepDataSchema,
  advanceData: stepDataSchema,
  data: characterDataSchema,
  mode: z.string(),
})

// Status schema with health monitoring
export const agentStatusSchema = z.object({
  active: z.boolean(),
  lastActive: z.date(),
  healthCheck: z.date(),
  platformStatus: z.record(z.boolean()),
  runningState: z.enum(["running", "stopped", "error", "disabled"]),
  lastError: z.string().optional(),
  platforms: z.array(z.string()),
})

// Analytics schema for tracking metrics
export const agentAnalyticsSchema = z.object({
  postCount: z.number(),
  replyCount: z.number(),
  engagementRate: z.number(),
  timestamp: z.date(),
  platformMetrics: z.record(
    z.object({
      posts: z.number(),
      replies: z.number(),
      engagement: z.number(),
    })
  ),
})

// Complete agent schema for creation/updates
export const agentCreateSchema = z.object({
  name: z.string().min(1),
  clients: z.array(z.string()),
  plugins: z.array(z.string()),
  topics: z.array(z.string()),
  system: z.string(),
  adjectives: z.array(z.string()),
  style: z.object({
    all: z.array(z.string()),
    chat: z.array(z.string()),
    post: z.array(z.string()),
  }),
  modelProvider: z.string(),
  settings: z.object({
    model: z.string(),
    TWITTER_USERNAME: z.string(),
    TWITTER_PASSWORD: z.string(),
    TWITTER_EMAIL: z.string(),
    POST_INTERVAL_MIN: z.string(),
    POST_INTERVAL_MAX: z.string(),
  }),
  bio: z.array(z.string()),
  lore: z.array(z.string()),
  knowledge: z.array(z.string()),
  messageExamples: z.array(z.string()),
  postExamples: z.array(z.string()),
  agentId: z.string().optional(),
  linkedIn: z.string().optional(),
  website: z.string().optional(),
})

// Background data schema
export const agentBackgroundSchema = z.object({
  linkedIn: z.string(),
  website: z.string(),
})

// Profile data schema
export const agentProfileSchema = z.object({
  name: z.string(),
  bio: z.array(z.string()),
  description: z.string(),
  lore: z.array(z.string()),
  postExamples: z.array(z.string()),
})

// Voice data schema
export const agentVoiceSchema = z.object({
  adjectives: z.array(z.string()),
  knowledge: z.array(z.string()),
  topics: z.array(z.string()),
  style: z.array(z.string()),
  template: z.boolean(),
  terms: z.boolean(),
})

// Advanced settings schema
export const agentAdvanceSchema = z.object({
  model: z.string(),
  suggestedReplies: z.boolean(),
  postRange: z.object({
    min: z.number(),
    max: z.number(),
  }),
})

// Clone agent schema
export const agentCloneSchema = z.object({
  id: z.string(),
  name: z.string(),
  username: z.string(),
  password: z.string(),
  template: z.boolean(),
})

// Load agent schema
export const agentLoadSchema = z.object({
  agentId: z.string(),
})

// Connect agent schema
export const agentConnectSchema = z.object({
  agentId: z.string(),
  status: z.string(),
})

export const multipleSelectSchema = z.object({
  value: z.string(),
  label: z.string(),
  disabled: z.boolean().optional(),
})

export const onboardingSchema = z.object({
  industry: z
    .array(multipleSelectSchema)
    .min(1, { message: "Industry is required" }),
  hours: z.coerce.number().min(1, { message: "Hours is required" }),
  socialChannels: z
    .array(multipleSelectSchema)
    .min(1, { message: "Social channel is required" }),
  priorities: z
    .array(z.string())
    .min(1, { message: "Priorities are required" }),
})
