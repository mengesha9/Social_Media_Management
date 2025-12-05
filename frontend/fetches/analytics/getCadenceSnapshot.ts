"use client"

import { AGENT_CADENCE_RECOMPUTE_URL, AGENT_CADENCE_URL } from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { CadenceSnapshot } from "@squib/db"

type CadenceResponse = {
  snapshot: CadenceSnapshot
  sampleSize?: number
  confidenceScore?: number
}

export async function getCadenceSnapshot(
  agentId: string,
  platform: string,
): Promise<CadenceSnapshot | null> {
  // Validate inputs to prevent invalid URLs
  if (!agentId || !platform) {
    throw new Error("agentId and platform are required")
  }

  // Construct URL with search params - use window.location.origin as base for relative URLs
  const baseUrl = AGENT_CADENCE_URL(agentId)
  const url = new URL(baseUrl, window.location.origin)
  url.searchParams.set("platform", platform)

  const res = await fetchWithAuthClient(url.toString(), {
    method: "GET",
  })

  if (res.status === 404) {
    return null
  }

  if (!res.ok) {
    const message = await safeReadText(res)
    throw new Error(message || "Failed to fetch cadence snapshot")
  }

  const data = (await res.json()) as CadenceResponse
  return data.snapshot
}

export async function recomputeCadenceSnapshot(
  agentId: string,
  platform: string,
  options?: { lookbackDays?: number },
): Promise<CadenceSnapshot> {
  const res = await fetchWithAuthClient(AGENT_CADENCE_RECOMPUTE_URL(agentId), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      platform,
      lookbackDays: options?.lookbackDays,
    }),
  })

  if (!res.ok) {
    const message = await safeReadText(res)
    throw new Error(message || "Failed to recompute cadence snapshot")
  }

  const data = (await res.json()) as CadenceResponse
  return data.snapshot
}

async function safeReadText(res: Response): Promise<string | null> {
  try {
    return await res.text()
  } catch {
    return null
  }
}
