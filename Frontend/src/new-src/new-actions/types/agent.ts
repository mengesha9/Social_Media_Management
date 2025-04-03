import { agentsTable } from "@/db/schema/agent/agent-schema"
import { InferSelectModel } from "drizzle-orm"

export type AgentSchema = InferSelectModel<typeof agentsTable>

export type AgentStatusSchema = {
  [key: string]: boolean
}
