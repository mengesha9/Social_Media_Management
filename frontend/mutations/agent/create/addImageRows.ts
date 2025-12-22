"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import validateAgentAccess from "@/lib/utils/validateAgentAccess"
import { agentsTable, db, eq, imageUploadsTable, InferSelectModel } from "@squib/db"

export async function addImageRows(
  imageRows: { name: string; path: string; size: number }[],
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
    const existingImages = await db.query.imageUploadsTable.findMany({
      where: eq(imageUploadsTable.agentId, agentId),
    })

    const userPlan = user.plan
    // Trial users get Pro benefits (unlimited uploads)
    const imageLimit =
      userPlan === "pro" || userPlan === "trial" ? 999 : userPlan === "standard" ? 5 : 2

    if (existingImages.length + imageRows.length > imageLimit) {
      if (imageLimit === 999) {
        return {
          data: null,
          error: `Maximum limit of 999 images reached`,
        }
      }
      const planName = userPlan === "standard" ? "Standard" : "Free"
      return {
        data: null,
        error: `${planName} plan limit: ${imageLimit} images. Upgrade to Pro for unlimited uploads.`,
      }
    }

    const insertedRows = (await db
      .insert(imageUploadsTable)
      .values(
        imageRows.map((image) => ({
          name: image.name,
          path: image.path,
          size: image.size,
          agentId: foundAgent.id,
        })),
      )
      .returning({
        id: imageUploadsTable.id,
        name: imageUploadsTable.name,
        path: imageUploadsTable.path,
        size: imageUploadsTable.size,
      })) as {
      id: string
      name: string
      path: string
      signedUrl?: string | undefined
      size: number
    }[]

    return { data: insertedRows, error: null }
  } catch (error) {
    return { data: null, error: "Error adding image rows" }
  }
}
