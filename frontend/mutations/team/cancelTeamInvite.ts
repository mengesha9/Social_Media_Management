"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function cancelTeamInvite(inviteId: string) {
  try {
    const trpc = await createServerTRPCClient()
    const result = await trpc.team.cancelTeamInvite.mutate({ inviteId })

    if (!result.success) {
      return {
        error: "Failed to cancel team invite",
      }
    }

    return {
      error: null,
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to cancel team invite",
    }
  }
}
