// Base Types
export enum Model {
  CLAUDE_3_OPUS = "claude-3-opus-20240229",
  CLAUDE_3_SONNET = "claude-3-sonnet-20240229",
}

// Database Schema Types (matching Drizzle schema)
export interface AgentData {
  id: string
  userId: string
  name: string
  clients: string[]
  modelProvider: string
  voiceModel: Model
  characterId: string
  createdAt: string
  updatedAt: string
  status?: {
    active: boolean
    lastActive: string
  }
}

export interface AgentDataNoStatus {
  name: string
  id: string
  createdAt: Date
  userId: string
  clients: string[]
  modelProvider: string
  voiceModel: string
  characterId: string
  updatedAt: Date
}

export type LikeActionData = {
  postId: string
  postAuthorId: string
  postContent: string
}

export type RepostActionData = LikeActionData

export type PostActionData = {
  postId?: string
  postContent: string
}

export type ReplyActionData = {
  postId: string
  postAuthorId: string
  postContent: string
  replyContent: string
}

export interface AgentAction {
  id: string
  agentId: string
  client: string
  type: "post" | "reply" | "like" | "repost"
  status: "rejected" | "pending" | "approved"
  data: LikeActionData | RepostActionData | PostActionData | ReplyActionData
  createdAt: Date
  updatedAt: Date
  rejectionReason: string | null
}

export interface AgentMetrics {
  time: Date
  agentId: string
  client: string
  likesSentCount: number
  postsSentCount: number
  repliesSentCount: number
  repostsSentCount: number
  likesReceivedCount: number
  repliesReceivedCount: number
  repostsReceivedCount: number
}

export interface DirectAgentAction {
  id: string
  agent_id: string
  client: string
  type: "post" | "reply" | "like" | "repost"
  status: "rejected" | "pending" | "approved"
  rejection_reason?: string
  data: LikeActionData | RepostActionData | PostActionData | ReplyActionData
  created_at: Date
  updated_at: Date
}

export interface AgentBehaviorLimits {
  id: string
  agentId: string
  requiresPostAndReplyApproval: boolean
  twitter: {
    maxPostsPerDay: number
    minPostsPerDay: number
    maxRepliesPerDay: number
    minRepliesPerDay: number
    maxLikesPerDay: number
    minLikesPerDay: number
    maxRetweetsPerDay: number
    minRetweetsPerDay: number
  }
}

export interface AgentAuth {
  id: string
  agentId: string
  twitter: {
    username: string
    password: string
    email: string
  }
}

export interface AgentBackgroundData {
  id: string
  agentId: string
  linkedIn: string
  website: string
}

// API Types
export interface AgentStatus {
  active: boolean
  lastActive: Date
  healthCheck: Date
  platformStatus: Record<string, string | boolean | number>
  runningState: "running" | "stopped" | "error"
  platforms: string[]
}

export interface AgentStyle {
  all: string[]
  chat: string[]
  post: string[]
}

export interface AgentSettings {
  model: Model
  TWITTER_USERNAME: string
  TWITTER_PASSWORD: string
  TWITTER_EMAIL: string
  POST_INTERVAL_MIN: string
  POST_INTERVAL_MAX: string
}

// Form State Types
export interface StepData<T = Record<string, unknown>> {
  data: T
  isComplete: boolean
}

export interface AuthDataType {
  username: string
  password: string
  email: string
}

export interface BackgroundDataType {
  linkedIn: string
  website: string
}

export interface ProfileDataType {
  name: string
  bio: string[]
  system: string
  lore: string[]
  postExamples: string[]
}

export interface VoiceDataType {
  adjectives: string[]
  knowledge: string[]
  topics: string[]
  style: string[]
  template: boolean
  terms: boolean
}

export interface AdvanceDataType {
  model: Model
  suggestedReplies: boolean
  postRange: {
    min: number
    max: number
  }
}

export interface AgentState {
  buildStep: number
  authData: StepData<AuthDataType>
  backgroundData: StepData<BackgroundDataType>
  profileData: StepData<ProfileDataType>
  voiceData: StepData<VoiceDataType>
  advanceData: StepData<AdvanceDataType>
  mode: "build" | "edit"
}

// API Response Types
export interface FetchedAgent {
  id: string
  agentId: string
  name: string
  label: string
  status: AgentStatus
  description: string
  topics: string[]
  adjectives: string[]
  style: AgentStyle
  modelProvider: string
  settings: AgentSettings
  bio: string[]
  lore: string[]
  knowledge: string[]
  messageExamples: string[]
  postExamples: string[]
  linkedIn: string
  website: string
  system: string
  character?: {
    authData: {
      isComplete: boolean
    }
  }
}

// Character Schema Types
export interface CharacterSchema {
  name: string
  plugins: string[]
  clients: string[]
  modelProvider: string
  settings: {
    secrets: Record<string, string | number | boolean>
    voice: {
      model: string
    }
  }
  system: string
  bio: string[]
  lore: string[]
  messageExamples: string[]
  postExamples: string[]
  adjectives: string[]
  topics: string[]
  style: AgentStyle
}

// Form Data Structure
export interface AgentDataStructure extends AgentState {
  data: {
    adjectives: string[]
    bio: string[]
    clients: string[]
    knowledge: string[]
    linkedIn: string
    lore: string[]
    messageExamples: { role: string; content: { text: string } }[][]
    modelProvider: string
    name: string
    plugins: unknown[]
    postExamples: string[]
    settings: AgentSettings
    style: AgentStyle
    system: string
    topics: string[]
    website: string
  }
}

// API Request Types
export interface CreateAgentRequest {
  agent: AgentData
  behaviorLimits: AgentBehaviorLimits
  auth: AgentAuth
  backgroundData: AgentBackgroundData
}

export interface UpdateAgentRequest {
  agentId: string
  data: Partial<CreateAgentRequest>
}

export interface UpdateAgentStatusRequest {
  agentId: string
  runningState: "running" | "stopped" | "error" | "disabled"
  config?: CreateAgentRequest
}

export interface AgentResponse {
  success: boolean
  message: string
  agentId?: string
}

// Form Data Types
export interface AuthData {
  isComplete: boolean
  data: AuthDataType
}

export interface BackgroundData {
  isComplete: boolean
  data: BackgroundDataType
}

export interface ProfileData {
  isComplete: boolean
  data: ProfileDataType
}

export interface VoiceData {
  isComplete: boolean
  data: VoiceDataType
}

export interface AdvanceData {
  isComplete: boolean
  data: AdvanceDataType
}

export const defaultAuthData: AuthData = {
  isComplete: false,
  data: {
    username: "",
    password: "",
    email: "",
  },
}

export const defaultBackgroundData: BackgroundData = {
  isComplete: false,
  data: {
    linkedIn: "",
    website: "",
  },
}

export const defaultProfileData: ProfileData = {
  isComplete: false,
  data: {
    name: "",
    bio: [],
    system: "",
    lore: [],
    postExamples: [],
  },
}

export const defaultVoiceData: VoiceData = {
  isComplete: false,
  data: {
    adjectives: [],
    knowledge: [],
    topics: [],
    style: [],
    template: false,
    terms: false,
  },
}

export const defaultAdvanceData: AdvanceData = {
  isComplete: false,
  data: {
    model: Model.CLAUDE_3_SONNET,
    suggestedReplies: false,
    postRange: { min: 1, max: 100 },
  },
}

export const initialAgentState: AgentState = {
  buildStep: 0,
  authData: defaultAuthData,
  backgroundData: defaultBackgroundData,
  profileData: defaultProfileData,
  voiceData: defaultVoiceData,
  advanceData: defaultAdvanceData,
  mode: "build",
}
