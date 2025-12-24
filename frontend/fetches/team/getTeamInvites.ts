"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export async function getTeamInvites() {
  try {
    const trpc = await createServerTRPCClient()
    const result = await trpc.team.listTeamInvites.query()

    if (!result.success) {
      return {
        data: null,
        error: "Failed to fetch team invites",
      }
    }

    return {
      data: result.invites,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to fetch team invites",
    }
  }
}
