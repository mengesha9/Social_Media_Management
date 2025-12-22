"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { checkAgentAccess } from "@/utils/checkAgentAccess"
import {
  agencyBucketsTable,
  agentsTable,
  credentialsTable,
  db,
  eq,
  InferSelectModel,
} from "@squib/db"

export async function updateAgentCredentials(agentId: string, credentialsId: string) {
  try {
    const { data, error } = await getUserInfo({
      withCredentials: true,
      withAgents: true,
      withAgencyRole: true,
    })
    if (!data || error) {
      return { foundCredentials: null, error: "User not found" }
    }

    const { hasAccess, error: accessError } = await checkAgentAccess(agentId, data.id, "write")
    if (!hasAccess) {
      return { foundCredentials: null, error: accessError || "Access denied" }
    }

    // First, check if this is an agency agent by looking up the agent with its bucket
    const agentWithBucket = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
      with: {
        agencyBucket: true,
      },
    })

    if (!agentWithBucket) {
      return { foundCredentials: null, error: "Agent not found" }
    }

    // Check if this is an agency agent
    const isAgencyAgent = !!agentWithBucket.agencyBucketId

    if (isAgencyAgent) {
      // For agency agents, verify user has permission and use agency credentials
      const userRole = data.agencyRole?.role
      const canManageCredentials = userRole === "owner" || userRole === "admin"

      if (!canManageCredentials) {
        return { foundCredentials: null, error: "You do not have permission to modify credentials" }
      }

      // Get the agency ID from the bucket
      const bucket = await db.query.agencyBucketsTable.findFirst({
        where: eq(agencyBucketsTable.id, agentWithBucket.agencyBucketId!),
      })

      if (!bucket || bucket.agencyId !== data.agencyId) {
        return { foundCredentials: null, error: "Agent does not belong to your organization" }
      }

      // Find the credential in agency credentials
      const foundCredentials = await db.query.credentialsTable.findFirst({
        where: eq(credentialsTable.id, credentialsId),
      })

      if (!foundCredentials || foundCredentials.agencyId !== data.agencyId) {
        return { foundCredentials: null, error: "Credentials not found in organization" }
      }

      if (agentWithBucket.client !== foundCredentials.client) {
        return { foundCredentials: null, error: "Agent and credentials client mismatch" }
      }

      // Update the agent
      await db.transaction(async (tx) => {
        await tx
          .update(agentsTable)
          .set({
            credentialsId,
          })
          .where(eq(agentsTable.id, agentId))
      })

      return { foundCredentials, error: null }
    }

    // For personal agents, use the existing logic
    const foundAgent = data.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
    )
    const foundCredentials = data.credentials.find(
      (credential: InferSelectModel<typeof credentialsTable>) => credential.id === credentialsId,
    )
    if (!foundAgent || !foundCredentials) {
      return { foundCredentials: null, error: "Agent or credentials not found" }
    }
    if (foundAgent.client !== foundCredentials.client) {
      return { foundCredentials: null, error: "Agent and credentials client mismatch" }
    }

    // Use transaction to prevent race conditions
    await db.transaction(async (tx) => {
      await tx
        .update(agentsTable)
        .set({
          credentialsId,
        })
        .where(eq(agentsTable.id, agentId))
    })
    return { foundCredentials, error: null }
  } catch (error) {
    return { foundCredentials: null, error: "Error updating agent credentials" }
  }
}
