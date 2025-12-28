"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export async function getTeamMembers() {
  try {
    const trpc = await createServerTRPCClient()
    const result = await trpc.team.listTeamMembers.query()

    if (!result.success) {
      return {
        data: null,
        error: "Failed to fetch team members",
      }
    }

    return {
      data: result.members,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to fetch team members",
    }
  }
}
