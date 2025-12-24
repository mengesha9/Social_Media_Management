"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function removeTeamMember(userId: string) {
  try {
    const trpc = await createServerTRPCClient()
    const result = await trpc.team.removeTeamMember.mutate({ userId })

    if (!result.success) {
      return {
        error: "Failed to remove team member",
      }
    }

    return {
      error: null,
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to remove team member",
    }
  }
}
