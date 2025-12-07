import { getPrivateEnv } from "@/utils/getPrivateEnv"
import logger from "@squib/logger"

type ExpressResponse<T> = {
  ok: boolean
  status: number
  body: T | null
}

const expressApiUrl = getPrivateEnv("EXPRESS_API_URL")
const expressSecret = getPrivateEnv("EXPRESS_SECRET")

const DEFAULT_TIMEOUT = 30000 // 30 seconds

async function callExpress<T>(
  path: string,
  init?: RequestInit,
  timeout: number = DEFAULT_TIMEOUT,
): Promise<ExpressResponse<T>> {
  if (!expressApiUrl || !expressSecret) {
    throw new Error("EXPRESS_API_URL or EXPRESS_SECRET is not configured")
  }

  const url = `${expressApiUrl}${path}`
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeout)

  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "X-Express-Secret": expressSecret,
        ...(init?.headers ?? {}),
      },
      cache: "no-store",
      signal: controller.signal,
    })

    clearTimeout(timeoutId)

    let body: T | null = null
    try {
      body = (await response.json()) as T
    } catch (error) {
      logger.warn("Failed to parse JSON response from express-api", {
        url,
        status: response.status,
        error: error instanceof Error ? error.message : String(error),
      })
      body = null
    }

    return {
      ok: response.ok,
      status: response.status,
      body,
    }
  } catch (error) {
    clearTimeout(timeoutId)

    // Log the error for debugging
    logger.error("Growth express-client fetch failed", {
      url,
      method: init?.method || "GET",
      error: error instanceof Error ? error.message : String(error),
      errorName: error instanceof Error ? error.name : "Unknown",
      timestamp: new Date().toISOString(),
    })

    // Re-throw so callers can handle it
    throw error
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
