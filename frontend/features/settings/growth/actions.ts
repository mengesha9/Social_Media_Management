"use server"

import { setWhitelist as _setWhitelist, uploadManualFollowCandidates } from "./growth-actions"

export async function uploadManualCandidatesAction(payload: {
  agentId: string
  handlesText?: string
  userIdsText?: string
  label?: string
}) {
  try {
    const usernames = (payload.handlesText || "")
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0)

    const userIds = (payload.userIdsText || "")
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter((s) => /^\d+$/.test(s))

    const result = await uploadManualFollowCandidates({
      agentId: payload.agentId,
      usernames: usernames.length ? usernames : undefined,
      userIds: userIds.length ? userIds : undefined,
      label: payload.label?.trim() || undefined,
    })

    return {
      success: true,
      status: 200,
      summary: result,
    }
  } catch (error) {
    return {
      success: false,
      status: 500,
      error: error instanceof Error ? error.message : "Upload failed",
    }
  }
}

export async function toggleWhitelistAction(payload: {
  agentId: string
  targetUsername?: string
  targetUserId?: string
  isWhitelisted: boolean
  reason?: string
}) {
  try {
    const result = await _setWhitelist(payload)
    return {
      success: true,
      status: 200,
      data: result,
    }
  } catch (error) {
    return {
      success: false,
      status: 500,
      error: error instanceof Error ? error.message : "Failed to toggle whitelist",
    }
  }
}
