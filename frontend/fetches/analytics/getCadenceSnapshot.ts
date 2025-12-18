"use client"

import { trpc } from "@/lib/trpc/client"
import { CadenceSnapshot } from "@squib/db"

export async function getCadenceSnapshot(
  agentId: string,
  platform: string,
): Promise<CadenceSnapshot | null> {
  // Validate inputs
  if (!agentId || !platform) {
    throw new Error("agentId and platform are required")
  }

  try {
    const result = await trpc.analytics.getCadence.query({
      agentId,
      platform: platform as "twitter" | "linkedin" | "reddit",
    })

    return result.snapshot
  } catch (error) {
    // Handle 404 case - if snapshot doesn't exist, return null
    if (error instanceof Error && error.message.includes("not found")) {
      return null
    }
    throw error
  }
}

export async function recomputeCadenceSnapshot(
  agentId: string,
  platform: string,
  options?: { lookbackDays?: number },
): Promise<CadenceSnapshot> {
  // Validate inputs
  if (!agentId || !platform) {
    throw new Error("agentId and platform are required")
  }

  const result = await trpc.analytics.recomputeCadence.mutate({
    agentId,
    platform: platform as "twitter" | "linkedin" | "reddit",
    lookbackDays: options?.lookbackDays,
  })

  return result.snapshot
}
