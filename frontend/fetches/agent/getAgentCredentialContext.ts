"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  agencyBucketsTable,
  agentsTable,
  credentialsTable,
  db,
  eq,
  InferSelectModel,
} from "@squib/db"

export type AgentCredentialContext = {
  isAgencyAgent: boolean
  credentials: InferSelectModel<typeof credentialsTable>[]
  canManageCredentials: boolean
  agencyRole: "owner" | "admin" | "member" | "viewer" | null
}

export async function getAgentCredentialContext(
  agentId: string,
): Promise<{ data: AgentCredentialContext | null; error: string | null }> {
  try {
    const { data: user, error } = await getUserInfo({
      withCredentials: true,
      withAgencyRole: true,
    })

    if (!user || error) {
      return { data: null, error: "User not found" }
    }

    // Get the agent with its bucket info
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
      with: {
        agencyBucket: true,
      },
    })

    if (!agent) {
      return { data: null, error: "Agent not found" }
    }

    const isAgencyAgent = !!agent.agencyBucketId

    if (isAgencyAgent) {
      // Verify the agent belongs to user's agency
      if (!agent.agencyBucketId) {
        return { data: null, error: "Invalid agent configuration" }
      }

      const bucket = await db.query.agencyBucketsTable.findFirst({
        where: eq(agencyBucketsTable.id, agent.agencyBucketId),
      })

      if (!bucket || bucket.agencyId !== user.agencyId) {
        return { data: null, error: "Agent does not belong to your organization" }
      }

      // Fetch agency credentials
      const agencyCredentials = await db.query.credentialsTable.findMany({
        where: eq(credentialsTable.agencyId, user.agencyId!),
      })

      // Sanitize credentials (remove passwords)
      const sanitizedCredentials = agencyCredentials.map((credential) => {
        if (credential.data.client === "twitter" && "password" in credential.data) {
          return {
            ...credential,
            data: {
              ...credential.data,
              password: "",
            },
          }
        }
        return credential
      })

      const userRole = user.agencyRole?.role ?? null
      const canManageCredentials = userRole === "owner" || userRole === "admin"

      return {
        data: {
          isAgencyAgent: true,
          credentials: sanitizedCredentials,
          canManageCredentials,
          agencyRole: userRole,
        },
        error: null,
      }
    }

    // For personal agents, return user credentials
    return {
      data: {
        isAgencyAgent: false,
        credentials: user.credentials,
        canManageCredentials: true, // Users can always manage their own credentials
        agencyRole: null,
      },
      error: null,
    }
  } catch (error) {
    console.error("Error fetching agent credential context:", error)
    return { data: null, error: "Failed to fetch credential context" }
  }
}
