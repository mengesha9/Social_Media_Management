"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { encryptPassword } from "@/lib/encryptPassword"
import { agentTwitterCredsSchema } from "@/schemas/analytics/agent-settings-schema"
import { db, elizaAgentTable, eq } from "@squib/db"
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

    const { data: encryptedPassword, error: encryptError } =
      await encryptPassword(creds.password)
    if (encryptError || !encryptedPassword) {
      return { error: "Could not encrypt password" }
    }

    await db
      .update(elizaAgentTable)
      .set({
        settings: {
          ...agent.settings,
          TWITTER_USERNAME: creds.username,
          TWITTER_EMAIL: creds.email,
          TWITTER_PASSWORD: encryptedPassword,
        },
      })
      .where(eq(elizaAgentTable.id, agentId))
    return { error: null }
  } catch (error) {
    return { error: "Could not update agent twitter creds" }
  }
}
