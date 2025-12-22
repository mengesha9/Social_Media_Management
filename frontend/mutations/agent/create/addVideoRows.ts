"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import validateAgentAccess from "@/lib/utils/validateAgentAccess"
import { agentsTable, db, eq, InferSelectModel, videoUploadsTable } from "@squib/db"

export async function addVideoRows(
  videoRows: { name: string; path: string; size: number; mimeType: string }[],
  agentId: string,
) {
  try {
    const { data: user, error: userError } = await getUserInfo({
      withAgents: true,
      withAgencyRole: true,
    })
    if (userError || !user) {
      return { data: null, error: "User not found" }
    }

    // Validate agency access - requires admin role to modify knowledge
    const hasAccess = await validateAgentAccess(agentId, user.id, "admin")
    if (!hasAccess) {
      return { data: null, error: "You do not have permission to modify this agent's knowledge" }
    }

    const foundAgent = user.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
    )
    if (!foundAgent) {
      return { data: null, error: "Agent not found" }
    }

    // Check plan-based upload limits
    const existingVideos = await db.query.videoUploadsTable.findMany({
      where: eq(videoUploadsTable.agentId, agentId),
    })

    const userPlan = user.plan
    // Trial users get Pro benefits (unlimited uploads)
    const videoLimit =
      userPlan === "pro" || userPlan === "trial" ? 999 : userPlan === "standard" ? 5 : 2

    if (existingVideos.length + videoRows.length > videoLimit) {
      if (videoLimit === 999) {
        return {
          data: null,
          error: `Maximum limit of 999 videos reached`,
        }
      }
      const planName = userPlan === "standard" ? "Standard" : "Free"
      return {
        data: null,
        error: `${planName} plan limit: ${videoLimit} videos. Upgrade to Pro for unlimited uploads.`,
      }
    }

    const insertedRows = (await db
      .insert(videoUploadsTable)
      .values(
        videoRows.map((video) => ({
          name: video.name,
          path: video.path,
          size: video.size,
          mimeType: video.mimeType,
          agentId: foundAgent.id,
        })),
      )
      .returning({
        id: videoUploadsTable.id,
        name: videoUploadsTable.name,
        path: videoUploadsTable.path,
        size: videoUploadsTable.size,
        mimeType: videoUploadsTable.mimeType,
      })) as {
      id: string
      name: string
      path: string
      size: number
      mimeType: string
      signedUrl?: string | undefined
    }[]

    return { data: insertedRows, error: null }
  } catch (error) {
    return { data: null, error: "Error adding video rows" }
  }
}
