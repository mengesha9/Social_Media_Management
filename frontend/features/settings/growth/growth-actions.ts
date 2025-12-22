"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export async function uploadManualFollowCandidates(payload: {
  agentId: string
  usernames?: string[]
  userIds?: string[]
  label?: string
}) {
  const trpc = await createServerTRPCClient()
  return await trpc.growth.uploadManualFollowCandidates.mutate(payload)
}

export async function getFollowSettings(agentId: string) {
  const trpc = await createServerTRPCClient()
  return await trpc.growth.getFollowSettings.query({ agentId })
}

export async function updateFollowSettings(payload: {
  agentId: string
  patch: Record<string, any>
}) {
  const trpc = await createServerTRPCClient()
  return await trpc.growth.updateFollowSettings.mutate(payload)
}

export async function setWhitelist(payload: {
  agentId: string
  targetUserId?: string
  targetUsername?: string
  isWhitelisted: boolean
  reason?: string
}) {
  const trpc = await createServerTRPCClient()
  return await trpc.growth.setWhitelist.mutate(payload)
}

export async function getWhitelistedUsers(agentId: string) {
  const trpc = await createServerTRPCClient()
  return await trpc.growth.getWhitelistedUsers.query({ agentId })
}
