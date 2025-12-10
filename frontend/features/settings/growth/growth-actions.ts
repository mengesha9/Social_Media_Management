"use server"

import { getPrivateEnv } from "@/utils/getPrivateEnv"

type ExpressResponse<T> = {
  ok: boolean
  status: number
  body: T | null
}

async function callExpress<T>(path: string, init?: RequestInit): Promise<ExpressResponse<T>> {
  const expressApiUrl = getPrivateEnv("EXPRESS_API_URL")
  const expressSecret = getPrivateEnv("EXPRESS_SECRET")

  if (!expressApiUrl || !expressSecret) {
    console.error("[growth-actions] Missing environment variables:", {
      EXPRESS_API_URL: expressApiUrl ? "✓ set" : "✗ missing",
      EXPRESS_SECRET: expressSecret ? "✓ set" : "✗ missing",
    })
    throw new Error(
      `EXPRESS_API_URL or EXPRESS_SECRET is not configured. EXPRESS_API_URL: ${expressApiUrl ? "set" : "missing"}, EXPRESS_SECRET: ${expressSecret ? "set" : "missing"}`,
    )
  }

  const response = await fetch(`${expressApiUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Express-Secret": expressSecret,
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  })

  let body: T | null = null
  try {
    body = (await response.json()) as T
  } catch {
    body = null
  }

  return {
    ok: response.ok,
    status: response.status,
    body,
  }
}

export async function uploadManualFollowCandidates(payload: {
  agentId: string
  usernames?: string[]
  userIds?: string[]
  label?: string
}) {
  return callExpress<{
    success: boolean
    provided: number
    resolved: number
    stored: number
    skippedExisting: number
    label?: string
    error?: string
  }>(`/growth/follow-candidates/manual-upload`, {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export async function getFollowSettings(agentId: string) {
  return callExpress<{ success: boolean; settings: any; error?: string }>(
    `/growth/follow-settings/${encodeURIComponent(agentId)}`,
    { method: "GET" },
  )
}

export async function updateFollowSettings(payload: {
  agentId: string
  patch: Record<string, any>
}) {
  return callExpress<{ success: boolean; settings: any; error?: string }>(
    `/growth/follow-settings/update`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  )
}

export async function setWhitelist(payload: {
  agentId: string
  targetUserId?: string
  targetUsername?: string
  isWhitelisted: boolean
  reason?: string
}) {
  return callExpress<{
    success: boolean
    agentId: string
    targetUserId: string
    isWhitelisted: boolean
    updatedCount: number
    error?: string
  }>(`/growth/whitelist`, {
    method: "POST",
    body: JSON.stringify(payload),
  })
}
