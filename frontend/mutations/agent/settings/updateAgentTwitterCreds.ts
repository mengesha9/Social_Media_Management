"use server"
import "server-only"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { encryptPassword } from "@squib/encryption"
import { agentTwitterCredsSchema } from "@/schemas/analytics/agent-settings-schema"
import { db, agentsTable, eq } from "@squib/db"
import z from "zod"

export default async function updateAgentTwitterCreds(
  agentId: string,
  creds: z.infer<typeof agentTwitterCredsSchema>
) {
  try {
    const { data: user, error } = await getUserInfo()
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

    await db
      .update(agentsTable)
      .set({
        settings: {
          ...agent.settings,
          TWITTER_USERNAME: creds.username,
          TWITTER_EMAIL: creds.email,
          TWITTER_PASSWORD: encryptedPassword,
        },
      })
      .where(eq(agentsTable.id, agentId))
    return { error: null }
  } catch (error) {
    return { error: "Could not update agent twitter creds" }
  }
}
