"use server"

import { credentialsTable, db, eq, agentsTable, agentUserLogsTable, usersTable } from "@squib/db"
import { createClient } from "@/lib/supabase/server"
import { createServerTRPCClient } from "@/lib/trpc/server"

export async function deleteCredential(credId: string) {
  try {
    // Get authenticated user
    const supabase = await createClient()
    const { data: authData, error: authError } = await supabase.auth.getUser()

    if (authError || !authData.user) {
      return { error: "Not authenticated" }
    }

    // Get user with agents and credentials
    const user = (await db.query.usersTable.findFirst({
      where: eq(usersTable.id, authData.user.id),
      with: {
        agents: {
          with: {
            credentials: true,
          },
        },
        credentials: true,
      },
    })) as any

    if (!user) {
      return { error: "User not found" }
    }

    const foundCredential = user.credentials?.find((cred: any) => cred.id === credId)
    if (!foundCredential) {
      return { error: "Credential not found" }
    }

    const trpc = await createServerTRPCClient()

    // Use transaction to ensure atomicity
    await db.transaction(async (tx) => {
      // Find all agents using this credential
      const affectedAgents = user.agents.filter((agent: any) => agent.credentialsId === credId)

      // Stop running agents and update their status
      for (const agent of affectedAgents) {
        if (agent.status === "running") {
          try {
            await trpc.sigma.stopAgent.mutate({ id: agent.id })
          } catch (error) {
            // Continue even if stop fails
            continue
          }

          await tx
            .update(agentsTable)
            .set({
              status: "stopped",
              statusReason: "Credentials removed - agent stopped automatically",
            })
            .where(eq(agentsTable.id, agent.id))

          // Log the change
          await tx.insert(agentUserLogsTable).values({
            agentId: agent.id,
            level: "warn",
            data: {
              message:
                "Agent stopped due to credential removal. Please reconnect your account to continue using the agent.",
              code: 999, // General error code
              hasAction: false,
              data: {
                type: "auto_stop",
                reason: "credentials_removed",
                timestamp: new Date().toISOString(),
              },
            },
          })
        }
      }

      // Delete the credential (agents' credentialsId will be set to NULL)
      await tx.delete(credentialsTable).where(eq(credentialsTable.id, credId))
    })

    return { error: null }
  } catch (error) {
    return { error: "Failed to delete credential" }
  }
}
