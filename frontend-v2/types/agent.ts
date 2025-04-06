import {
  actionsTable,
  actionStatusEnum,
  actionTypeEnum,
  agentsTable,
} from "@/db/schema"
import { InferSelectModel } from "drizzle-orm"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import { getAgentTopTweets } from "@/fetches/agent/getAgentTopTweets"
import { getAgentMetrics } from "@/fetches/agent/getAgentMetrics"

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
