import { actionsTable, agentsTable } from "@/db/schema"
import { InferSelectModel } from "drizzle-orm"

export type AgentInfo = InferSelectModel<typeof agentsTable>

export type ActionInfo = InferSelectModel<typeof actionsTable>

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
