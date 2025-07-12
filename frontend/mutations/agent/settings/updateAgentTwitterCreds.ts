"use server"
import "server-only"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { encryptPassword } from "@squib/encryption"
import { agentTwitterCredsSchema } from "@/schemas/analytics/agent-settings-schema"
import { db, agentsTable, eq, credentialsTable } from "@squib/db"
import z from "zod"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { GO_RESTART_AGENT_URL } from "@/constants/api"

export default async function updateAgentTwitterCreds(
  agentId: string,
  creds: z.infer<typeof agentTwitterCredsSchema>,
) {
  try {
    const { data: user, error } = await getUserInfo({ withAgents: true })
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find((agent) => agent.id === agentId)
    if (!agent) {
      return { error: "Agent not found" }
    }

    const validatedCreds = agentTwitterCredsSchema.safeParse(creds)
    if (!validatedCreds.success) {
      return { error: "Invalid credentials" }
    }

    const encryptedPassword = await encryptPassword(creds.password)
    if (!encryptedPassword) {
      return { error: "Could not encrypt password" }
    }
    if (!agent.credentialsId) {
      const [newCredential] = await db
        .insert(credentialsTable)
        .values({
          data: {
            client: "twitter",
            username: creds.username,
            email: creds.email,
            password: encryptedPassword,
          },
          client: "twitter",
        })
        .returning()
      await db
        .update(agentsTable)
        .set({
          credentialsId: newCredential.id,
        })
        .where(eq(agentsTable.id, agentId))
    } else {
      await db
        .update(credentialsTable)
        .set({
          data: {
            client: "twitter",
            username: creds.username,
            email: creds.email,
            password: encryptedPassword,
          },
        })
        .where(eq(credentialsTable.id, agent.credentialsId))
    }

    fetchWithAuthServer(GO_RESTART_AGENT_URL(agentId), {
      method: "POST",
    })

    return { error: null }
  } catch (error) {
    return { error: "Could not update agent twitter creds" }
  }
}
