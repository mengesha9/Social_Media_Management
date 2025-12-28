"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

interface InviteTeamMemberInput {
  email: string
  role: "admin" | "member" | "viewer"
  bucketIds?: string[]
}

export default async function inviteTeamMember(input: InviteTeamMemberInput) {
  try {
    const trpc = await createServerTRPCClient()
    const result = await trpc.team.inviteTeamMember.mutate(input)

    if (!result.success) {
      return {
        data: null,
        error: "Failed to invite team member",
      }
    }

    return {
      data: result,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to invite team member",
    }
  }
}
