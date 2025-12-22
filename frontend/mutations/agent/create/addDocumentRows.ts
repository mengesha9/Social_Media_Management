"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import validateAgentAccess from "@/lib/utils/validateAgentAccess"
import { agentsTable, db, documentUploadsTable, eq, InferSelectModel } from "@squib/db"

export async function addDocumentRows(
  documentRows: { name: string; path: string; size: number; mimeType: string }[],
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
      return {
        data: null,
        error: "Unauthorized: You do not have permission to modify this agent's knowledge",
      }
    }

    const foundAgent = user.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
    )
    if (!foundAgent) {
      return { data: null, error: "Agent not found" }
    }

    // Check plan-based upload limits
    const existingDocuments = await db.query.documentUploadsTable.findMany({
      where: eq(documentUploadsTable.agentId, agentId),
    })

    const userPlan = user.plan
    // Trial users get Pro benefits (unlimited uploads)
    const documentLimit =
      userPlan === "pro" || userPlan === "trial" ? 999 : userPlan === "standard" ? 10 : 2

    if (existingDocuments.length + documentRows.length > documentLimit) {
      if (documentLimit === 999) {
        return {
          data: null,
          error: `Maximum limit of 999 documents reached`,
        }
      }
      const planName = userPlan === "standard" ? "Standard" : "Free"
      return {
        data: null,
        error: `${planName} plan limit: ${documentLimit} documents. Upgrade to Pro for unlimited uploads.`,
      }
    }

    const insertedRows = await db
      .insert(documentUploadsTable)
      .values(
        documentRows.map((document) => ({
          name: document.name,
          path: document.path,
          size: document.size,
          mimeType: document.mimeType,
          agentId: foundAgent.id,
        })),
      )
      .returning()

    return { data: insertedRows, error: null }
  } catch (error) {
    return { data: null, error: "Error adding document rows" }
  }
}
