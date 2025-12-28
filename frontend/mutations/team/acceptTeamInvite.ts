"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function acceptTeamInvite(token: string) {
  try {
    const trpc = await createServerTRPCClient()
    const result = await trpc.team.acceptTeamInvite.mutate({ token })

    if (!result.success) {
      return {
        error: "Failed to accept invite",
      }
    }

    return {
      error: null,
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to accept invite",
    }
  }
}
