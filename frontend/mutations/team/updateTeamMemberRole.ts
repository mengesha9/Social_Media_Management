"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function updateTeamMemberRole(
  userId: string,
  role: "admin" | "member" | "viewer",
) {
  try {
    const trpc = await createServerTRPCClient()
    const result = await trpc.team.updateTeamMemberRole.mutate({ userId, role })

    if (!result.success) {
      return {
        error: "Failed to update team member role",
      }
    }

    return {
      error: null,
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to update team member role",
    }
  }
}
