"use server"

// import {
//   setWhitelist as _setWhitelist,
//   uploadManualFollowCandidates,
// } from "@/lib/growth/express-client"

import { setWhitelist as _setWhitelist, uploadManualFollowCandidates } from "./growth-actions"

export async function uploadManualCandidatesAction(payload: {
  agentId: string
  handlesText?: string
  userIdsText?: string
  label?: string
}) {
  const usernames = (payload.handlesText || "")
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)

  const userIds = (payload.userIdsText || "")
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s))

  const res = await uploadManualFollowCandidates({
    agentId: payload.agentId,
    usernames: usernames.length ? usernames : undefined,
    userIds: userIds.length ? userIds : undefined,
    label: payload.label?.trim() || undefined,
  })

  if (!res.ok) {
    return {
      success: false,
      status: res.status,
      error: res.body && (res.body as any).error ? (res.body as any).error : "Upload failed",
    }
  }

  return {
    success: true,
    status: res.status,
    summary: res.body,
  }
}

export async function toggleWhitelistAction(payload: {
  agentId: string
  targetUsername?: string
  targetUserId?: string
  isWhitelisted: boolean
  reason?: string
}) {
  const res = await _setWhitelist(payload)
  if (!res.ok || !res.body?.success) {
    return {
      success: false,
      status: res.status,
      error:
        res.body && (res.body as any).error
          ? (res.body as any).error
          : "Failed to toggle whitelist",
    }
  }
  return {
    success: true,
    status: res.status,
    data: res.body,
  }
}
