"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function updateTeamMemberBuckets(userId: string, bucketIds: string[]) {
  try {
    const trpc = await createServerTRPCClient()
    const result = await trpc.team.updateTeamMemberBuckets.mutate({ userId, bucketIds })

    if (!result.success) {
      return {
        error: "Failed to update team member buckets",
      }
    }

    return {
      error: null,
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to update team member buckets",
    }
  }
}
