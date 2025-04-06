import { agentsTable } from "@/new-src/db/schema/agent/agent-schema"
import { InferSelectModel } from "drizzle-orm"

export type Agent = InferSelectModel<typeof agentsTable>

export type AgentStatus = {
  [key: string]: boolean
}
