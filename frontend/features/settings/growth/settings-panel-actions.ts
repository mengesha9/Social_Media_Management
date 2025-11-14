"use server"

import { refreshSession } from "@/app/actions/refresh-session"
import { getFollowSettings as _get, updateFollowSettings as _update } from "@/lib/growth/express-client"

function withSessionRefresh<Args extends unknown[], Result>(
  action: (...args: Args) => Promise<Result>,
) {
  return async (...args: Args): Promise<Result> => {
    const refresh = await refreshSession()
    if (!refresh.success) {
      throw new Error(refresh.error || "Failed to refresh auth session")
    }
    return action(...args)
  }
}

export const getFollowSettingsAction = withSessionRefresh(async (agentId: string) => {
  const res = await _get(agentId)
  if (!res.ok || !res.body?.success) {
    throw new Error(res.body?.error || "Failed to load follow settings")
  }
  return res.body.settings
})

export const updateFollowSettingsAction = withSessionRefresh(
  async (params: { agentId: string; patch: Record<string, any> }) => {
    const res = await _update(params)
    if (!res.ok || !res.body?.success) {
      throw new Error(res.body?.error || "Failed to update follow settings")
    }
    return res.body.settings
  },
)




