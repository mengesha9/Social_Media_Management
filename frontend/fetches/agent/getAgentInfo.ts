import { actionsTable, agentsTable, db, desc, eq, type InferSelectModel } from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"

export const getAgentInfo = async (
  agentId: string,
  {
    withActions = false,
    withSettings = false,
    withCharacter = false,
    withCredentials = false,
    withLogs = false,
    withImages = false,
    withDocuments = false,
    withVideos = false,
    withBucket = false,
  }: {
    withActions?: boolean
    withSettings?: boolean
    withCharacter?: boolean
    withCredentials?: boolean
    withLogs?: boolean
    withImages?: boolean
    withDocuments?: boolean
    withVideos?: boolean
    withBucket?: boolean
  } = {},
) => {
  const { data, error } = await getUserInfo({
    withAgents: true,
    withClientAgentAccess: true,
    withAgencyRole: true,
  })
  if (error || !data) {
    return { data: null, error: "Error fetching user info" }
  }
  if (!data.agents.find((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)) {
    return { data: null, error: "Agent not found" }
  }

  const agent = await db.query.agentsTable.findFirst({
    where: eq(agentsTable.id, agentId),
    with: {
      actions: withActions
        ? {
            limit: 100,
            orderBy: desc(actionsTable.createdAt),
          }
        : undefined,
      settings: withSettings ? true : undefined,
      credentials: withCredentials ? true : undefined,
      logs: withLogs ? true : undefined,
      character: withCharacter ? true : undefined,
      images: withImages ? true : undefined,
      documents: withDocuments ? true : undefined,
      videos: withVideos ? true : undefined,
      agencyBucket: withBucket
        ? {
            with: {
              users: true,
            },
          }
        : undefined,
    },
  })
  if (!agent) {
    return { data: null, error: "Agent not found" }
  }
  return { data: agent, error: null }
}
