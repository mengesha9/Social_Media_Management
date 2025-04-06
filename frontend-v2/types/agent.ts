import { actionsTable, agentsTable } from "@/db/schema"
import { InferSelectModel } from "drizzle-orm"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"

export type AgentInfo = InferSelectModel<typeof agentsTable>

export type ActionInfo = InferSelectModel<typeof actionsTable>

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
