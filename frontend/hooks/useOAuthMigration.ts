"use client"

import { AgentInfo } from "@/types/agent"
import { useEffect, useState } from "react"

export interface OAuthMigrationInfo {
  needsMigration: boolean
  oldCredentialsAgents: AgentInfo<{ withCredentials: true }>[]
  shouldShowPrompt: boolean
}

/**
 * Hook to detect if user has agents with old cookie-based Twitter credentials
 * and needs to migrate to OAuth. Only shows prompts outside of platform settings.
 */
export function useOAuthMigration(
  agents: AgentInfo<{ withCredentials: true }>[] | undefined,
  currentPath: string | null,
): OAuthMigrationInfo {
  const [migrationInfo, setMigrationInfo] = useState<OAuthMigrationInfo>({
    needsMigration: false,
    oldCredentialsAgents: [],
    shouldShowPrompt: false,
  })

  useEffect(() => {
    if (!agents) {
      setMigrationInfo({
        needsMigration: false,
        oldCredentialsAgents: [],
        shouldShowPrompt: false,
      })
      return
    }

    // Find agents with old cookie-based Twitter credentials
    const oldCredentialsAgents = agents.filter((agent) => {
      if (agent.client !== "twitter" || !agent.credentials?.data) {
        return false
      }

      const credentials = agent.credentials.data

      // Check if it's old credentials (has password/cookieData but no oauthData)
      return (
        credentials.client === "twitter" &&
        !("oauthData" in credentials) &&
        ("password" in credentials || "cookieData" in credentials)
      )
    })

    const needsMigration = oldCredentialsAgents.length > 0

    // Only show prompt on dashboard/analytics pages, not on platform settings
    const shouldShowPrompt = !!(
      needsMigration &&
      currentPath &&
      !currentPath.includes("/settings/platforms") &&
      (currentPath.includes("/dashboard") || currentPath.includes("/analytics"))
    )

    setMigrationInfo({
      needsMigration,
      oldCredentialsAgents,
      shouldShowPrompt,
    })
  }, [agents, currentPath])

  return migrationInfo
}
