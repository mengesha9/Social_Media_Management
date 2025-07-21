import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import { getAgentMetrics } from "@/fetches/agent/getAgentMetrics"
import { getAgentTopTweets } from "@/fetches/agent/getAgentTopTweets"
import {
  actionsTable,
  agentLogsTable,
  agentSettingsTable,
  agentsTable,
  agentUserLogsTable,
  charactersTable,
  credentialsTable,
  imageUploadsTable,
  InferSelectModel,
} from "@squib/db"

type RawAgentInfo = InferSelectModel<typeof agentsTable>

export type BaseAgentInfo = Omit<RawAgentInfo, "settings" | "credentials" | "logs">

export interface AgentInfoParams {
  withActions?: boolean
  withSettings?: boolean
  withCredentials?: boolean
  withLogs?: boolean
  withIsDraft?: boolean
  withCharacter?: boolean
  withImages?: boolean
}

export type AgentInfo<T extends AgentInfoParams = {}> = BaseAgentInfo &
  (T extends { withActions: true } ? { actions: InferSelectModel<typeof actionsTable>[] } : {}) &
  (T extends { withSettings: true }
    ? { settings: InferSelectModel<typeof agentSettingsTable> | null }
    : {}) &
  (T extends { withCredentials: true }
    ? { credentials: InferSelectModel<typeof credentialsTable> | null }
    : {}) &
  (T extends { withLogs: true } ? { logs: InferSelectModel<typeof agentLogsTable>[] } : {}) &
  (T extends { withIsDraft: true } ? { isDraft: boolean } : {}) &
  (T extends { withCharacter: true }
    ? { character: InferSelectModel<typeof charactersTable> | null }
    : {}) &
  (T extends { withImages: true } ? { images: InferSelectModel<typeof imageUploadsTable>[] } : {})

export type ActionInfo = InferSelectModel<typeof actionsTable>

export type AgentErrorInfo = InferSelectModel<typeof agentUserLogsTable>

export type TopTweetsType = NonNullable<Awaited<ReturnType<typeof getAgentTopTweets>>["data"]>

export type AgentMetricsType = NonNullable<Awaited<ReturnType<typeof getAgentMetrics>>["data"]>

export type ActionType = "post" | "quote" | "reply" | "like" | "repost"
export type ActionApprovalStates = "rejected" | "pending" | "scheduled" | "approved"

export type FullAgentInfo = NonNullable<Awaited<ReturnType<typeof getAgentInfo>>["data"]>

export type ActionMetadata = {
  postContent?: string
  replyContent?: string
  tweet: Tweet
}

// dumped from eliza
export type Tweet = {
  bookmarkCount?: number
  conversationId?: string
  hashtags: string[]
  html?: string
  id?: string
  inReplyToStatus?: Tweet
  inReplyToStatusId?: string
  isQuoted?: boolean
  isPin?: boolean
  isReply?: boolean
  isRetweet?: boolean
  isSelfThread?: boolean
  likes?: number
  name?: string
  mentions: {
    id: string
    username?: string
    name?: string
  }[]
  permanentUrl?: string
  photos: {
    id: string
    url: string
    alt_text: string | undefined
  }[]
  place?: {
    id?: string
    place_type?: string
    name?: string
    full_name?: string
    country_code?: string
    country?: string
    bounding_box?: {
      type?: string
      coordinates?: number[][][]
    }
  }
  quotedStatus?: Tweet
  quotedStatusId?: string
  replies?: number
  retweets?: number
  retweetedStatus?: Tweet
  retweetedStatusId?: string
  text?: string
  thread: Tweet[]
  timeParsed?: Date
  timestamp?: number
  urls: string[]
  userId?: string
  username?: string
  videos: {
    id: string
    preview: string
    url?: string
  }[]
  views?: number
  sensitiveContent?: boolean
  poll?: {
    id: string
    options: {
      position: number
      label: string
      votes: number
    }[]
    duration_minutes?: number
    end_datetime?: string
    voting_status?: string
  } | null
}

export type AgentFrequencyLimit = {
  min: number
  max: number
}

export type AgentAuthData = {
  username: string
  password: string
  email: string
}

export type MessageExample = {
  user: string
  content: {
    text: string
  }
}

export type EvaluationMetadata =
  | "Tone"
  | "Writing Style"
  | "Content Length"
  | "Topic Focus"
  | "Personality"
  | "Engagement Style"

export type EvaluationPost = {
  content: string
  tone: string
  purpose: string
  styleTechniques: string[]
}

export type EvaluationPostFeedback = {
  post: EvaluationPost
  metadata: EvaluationMetadata[]
  feedback: string
}

export type CharacterEvaluation = {
  acceptedPosts: EvaluationPost[]
  rejectedPosts: EvaluationPost[]
  improvements: EvaluationPostFeedback[]
}

export type EvaluationPostEdit = {
  id: string
  content: string
  tone: string
  purpose: string
  styleTechniques: string[]
}

export type EvaluationPostEditFeedback = {
  id: string
  metadata: EvaluationMetadata[]
  feedback: string
}

export type CharacterEvaluationEdit = {
  acceptedPosts: EvaluationPostEdit[]
  rejectedPosts: EvaluationPostEdit[]
  improvements: EvaluationPostEditFeedback[]
}
