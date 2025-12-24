"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function resendTeamInvite(inviteId: string) {
  try {
    const trpc = await createServerTRPCClient()
    const result = await trpc.team.resendTeamInvite.mutate({ inviteId })

    if (!result.success) {
      return {
        error: "Failed to resend team invite",
      }
    }

    return {
      error: null,
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to resend team invite",
    }
  }
}
