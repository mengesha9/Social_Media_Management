import {
  actionsTable,
  actionStatusEnum,
  actionTypeEnum,
  agentsTable,
} from "@/db/schema"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import { getAgentMetrics } from "@/fetches/agent/getAgentMetrics"
import { getAgentTopTweets } from "@/fetches/agent/getAgentTopTweets"
import { InferSelectModel } from "drizzle-orm"

export type AgentInfo = InferSelectModel<typeof agentsTable>

export type ActionInfo = InferSelectModel<typeof actionsTable>

export type TopTweetsType = NonNullable<
  Awaited<ReturnType<typeof getAgentTopTweets>>["data"]
>

export type AgentMetricsType = NonNullable<
  Awaited<ReturnType<typeof getAgentMetrics>>["data"]
>

export type ActionType = (typeof actionTypeEnum.enumValues)[number]
export type ActionApprovalStates = (typeof actionStatusEnum.enumValues)[number]

export type FullAgentInfo = NonNullable<
  Awaited<ReturnType<typeof getAgentInfo>>["data"]
>

export type ActionMetadata = {
  postContent: string
  postId?: string
  replyContent?: string
  postAuthorId?: string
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
