import "server-only"

import {
  agencyBucketsTable,
  agentsTable,
  credentialsTable,
  db,
  eq,
  InferSelectModel,
} from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"

export type OrganizationCredential = InferSelectModel<typeof credentialsTable>

export type OrganizationAgent = InferSelectModel<typeof agentsTable> & {
  credentials: OrganizationCredential | null
}

export type OrganizationCredentialsResult = {
  credentials: OrganizationCredential[]
  agents: OrganizationAgent[]
  userRole: "owner" | "admin" | "member" | "viewer" | null
  canManageCredentials: boolean
}

export default async function getOrganizationCredentials(): Promise<{
  data: OrganizationCredentialsResult | null
  error: string | null
}> {
  const { data: user, error } = await getUserInfo({
    withOrganization: true,
    withAgencyRole: true,
  })

  if (!user || error) {
    return { data: null, error: "User not found" }
  }

  if (!user.agencyId) {
    return { data: null, error: "Organization not found" }
  }

  const userRole = user.agencyRole?.role ?? null
  const canManageCredentials = userRole === "owner" || userRole === "admin"

  // Fetch organization credentials
  const credentials = await db.query.credentialsTable.findMany({
    where: eq(credentialsTable.agencyId, user.agencyId),
  })

  // Strip passwords from Twitter credentials for security
  const sanitizedCredentials = credentials.map((credential) => {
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

  // Fetch organization agents (agents in buckets belonging to this agency)
  const buckets = await db.query.agencyBucketsTable.findMany({
    where: eq(agencyBucketsTable.agencyId, user.agencyId),
    with: {
      agents: true,
    },
  })

  // Flatten agents from all buckets
  const rawAgents = buckets.flatMap((bucket) => bucket.agents)

  // Map agents with their credentials (look them up from the sanitizedCredentials list)
  const agents: OrganizationAgent[] = rawAgents.map((agent) => {
    const credential = agent.credentialsId
      ? sanitizedCredentials.find((c) => c.id === agent.credentialsId) || null
      : null
    return {
      ...agent,
      credentials: credential,
    }
  })

  return {
    data: {
      credentials: sanitizedCredentials,
      agents,
      userRole,
      canManageCredentials,
    },
    error: null,
  }
}
