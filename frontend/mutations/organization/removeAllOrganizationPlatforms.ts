"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createServerTRPCClient } from "@/lib/trpc/server"
import {
  agencyBucketsTable,
  agentsTable,
  agentUserLogsTable,
  credentialsTable,
  db,
  eq,
} from "@squib/db"

export async function removeAllOrganizationPlatforms() {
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

    const agencyId = user.agencyId

    // Check if user has permission (owner or admin only)
    const userRole =
      "agencyRole" in user ? (user.agencyRole as { role: string } | null)?.role : null
    if (userRole !== "owner" && userRole !== "admin") {
      return { error: "You do not have permission to remove organization platforms" }
    }

    // Get all buckets for this organization with agents
    const buckets = await db.query.agencyBucketsTable.findMany({
      where: eq(agencyBucketsTable.agencyId, agencyId),
      with: {
        agents: true,
      },
    })

    // Flatten agents from all buckets
    const orgAgents = buckets.flatMap((bucket) => bucket.agents)

    const trpc = await createServerTRPCClient()

    // Use transaction to ensure atomicity
    await db.transaction(async (tx) => {
      // Find all agents that have credentials
      const agentsWithCredentials = orgAgents.filter((agent) => agent.credentialsId !== null)

      // Stop all running agents and update their status
      for (const agent of agentsWithCredentials) {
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
              statusReason: "All organization credentials removed - agent stopped automatically",
            })
            .where(eq(agentsTable.id, agent.id))

          // Log the change
          await tx.insert(agentUserLogsTable).values({
            agentId: agent.id,
            level: "warn",
            data: {
              message: "Agent stopped due to removal of all organization platform credentials",
              code: 999,
              hasAction: false,
              data: {
                type: "auto_stop",
                reason: "all_organization_credentials_removed",
                timestamp: new Date().toISOString(),
              },
            },
          })
        }
      }

      // Delete all credentials for the organization
      await tx.delete(credentialsTable).where(eq(credentialsTable.agencyId, agencyId))
    })

    return { error: null }
  } catch {
    return { error: "Failed to remove all organization platforms" }
  }
}
