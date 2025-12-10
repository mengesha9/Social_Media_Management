"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createServerTRPCClient } from "@/lib/trpc/server"
import {
  agencyBucketsTable,
  agentsTable,
  agentUserLogsTable,
  and,
  credentialsTable,
  db,
  eq,
} from "@squib/db"

export async function deleteOrganizationCredential(credId: string) {
  try {
    const { data: user, error: userError } = await getUserInfo({
      withOrganization: true,
      withAgencyRole: true,
    })

    if (userError || !user) {
      return { error: "Not authenticated" }
    }

    if (!user.agencyId) {
      return { error: "Organization not found" }
    }

    // Check if user has permission (owner or admin only)
    const userRole = user.agencyRole?.role
    if (userRole !== "owner" && userRole !== "admin") {
      return { error: "You do not have permission to delete organization credentials" }
    }

    // Find the credential and verify it belongs to the organization
    const credential = await db.query.credentialsTable.findFirst({
      where: and(eq(credentialsTable.id, credId), eq(credentialsTable.agencyId, user.agencyId)),
    })

    if (!credential) {
      return { error: "Credential not found or does not belong to this organization" }
    }

    // Get all buckets for this organization
    const buckets = await db.query.agencyBucketsTable.findMany({
      where: eq(agencyBucketsTable.agencyId, user.agencyId),
      with: {
        agents: true,
      },
    })

    // Flatten agents from all buckets
    const orgAgents = buckets.flatMap((bucket) => bucket.agents)

    const trpc = await createServerTRPCClient()

    // Use transaction to ensure atomicity
    await db.transaction(async (tx) => {
      // Find all agents using this credential
      const affectedAgents = orgAgents.filter((agent) => agent.credentialsId === credId)

      // Stop running agents and update their status
      for (const agent of affectedAgents) {
        if (agent.status === "running") {
          try {
            await trpc.sigma.stopAgent.mutate({ id: agent.id })
          } catch {
            // Continue even if stop fails
            continue
          }

          await tx
            .update(agentsTable)
            .set({
              status: "stopped",
              statusReason: "Organization credentials removed - agent stopped automatically",
            })
            .where(eq(agentsTable.id, agent.id))

          // Log the change
          await tx.insert(agentUserLogsTable).values({
            agentId: agent.id,
            level: "warn",
            data: {
              message:
                "Agent stopped due to organization credential removal. Please reconnect an account to continue using the agent.",
              code: 999,
              hasAction: false,
              data: {
                type: "auto_stop",
                reason: "organization_credentials_removed",
                timestamp: new Date().toISOString(),
              },
            },
          })
        }
      }

      // Delete the credential
      await tx.delete(credentialsTable).where(eq(credentialsTable.id, credId))
    })

    return { error: null }
  } catch {
    return { error: "Failed to delete organization credential" }
  }
}
