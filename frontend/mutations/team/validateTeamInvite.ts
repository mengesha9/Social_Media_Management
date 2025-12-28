"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function validateTeamInvite(token: string) {
  try {
    const trpc = await createServerTRPCClient()
    const result = await trpc.team.validateTeamInvite.query({ token })

    if (!result.success) {
      return {
        data: null,
        error: "Failed to validate invite",
      }
    }

    return {
      data: result.invite,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to validate invite",
    }
  }
}
