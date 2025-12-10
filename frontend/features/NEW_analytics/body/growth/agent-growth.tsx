"use client"

import FollowSettingsPanel from "@/features/settings/growth/follow-settings-panel"
import { getFollowSettings, updateFollowSettings } from "@/features/settings/growth/growth-actions"
import ManualUploadModal from "@/features/settings/growth/manual-upload-modal"
import WhitelistToggle from "@/features/settings/growth/whitelist-toggle"
import { toast } from "@/utils/toast"
import * as React from "react"
import { useAgentAnalytics } from "../../analytics-provider"

type FollowSettings = {
  agentId: string
  enabled: boolean
  mode: "disabled" | "manual_approval" | "auto" | string
  dailyFollowLimit: number
  dailyUnfollowLimit: number
  minDelaySeconds: number
  maxDelaySeconds: number
  unfollowPolicy:
    | "unfollow_all_after_grace"
    | "keep_mutual_engagers"
    | "non_reciprocators_only"
    | "retain_whitelist_only"
    | string
  gracePeriodDays: number
  minRelevanceScore: number
  pauseOnRateLimit: boolean
  pauseOnErrors: boolean
  errorThreshold: number
}

export default function AgentGrowth() {
  const { agentData } = useAgentAnalytics()
  const [settings, setSettings] = React.useState<FollowSettings | null>(null)
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    async function fetchSettings() {
      if (!agentData?.id) return

      setLoading(true)
      try {
        const res = await getFollowSettings(agentData.id)
        if (res.ok && res.body?.success) {
          setSettings(res.body.settings as FollowSettings)
        } else {
          // Request succeeded but returned an error response
          console.error("[agent-growth] Failed to load settings:", {
            status: res.status,
            body: res.body,
          })
          toast({
            title: "Failed to load growth settings",
            description: res.body?.error || "Please try again later",
            variant: "destructive",
          })
        }
      } catch (error) {
        // Request failed or threw an exception
        console.error("[agent-growth] Error loading growth settings:", error)
        const errorMessage = error instanceof Error ? error.message : "Unknown error"
        toast({
          title: "Failed to load growth settings",
          description: errorMessage,
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    fetchSettings()
  }, [agentData?.id])

  const handleSaveSettings = async (patch: Partial<FollowSettings>) => {
    if (!agentData?.id) return

    try {
      const res = await updateFollowSettings({ agentId: agentData.id, patch })
      if (res.ok && res.body?.success) {
        // Update local state with the patch
        setSettings((prev) => (prev ? { ...prev, ...patch } : null))
      } else {
        throw new Error("Failed to update settings")
      }
    } catch (error) {
      throw error // Let FollowSettingsPanel handle the error display
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-muted-foreground text-sm">Loading growth settings...</div>
      </div>
    )
  }

  return (
    <div className="space-y-8 p-4">
      <div>
        <h1 className="text-2xl font-semibold">Follower Farming</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Manage automated follow/unfollow settings and curated target accounts
        </p>
      </div>

      {settings ? (
        <FollowSettingsPanel
          agentId={agentData.id}
          initial={settings}
          onSave={handleSaveSettings}
        />
      ) : (
        <div className="text-muted-foreground text-sm">No settings found</div>
      )}

      <div className="space-y-3">
        <h2 className="text-xl font-medium">Manual follow candidates</h2>
        <p className="text-muted-foreground text-sm">
          Paste handles or upload a CSV to add curated Twitter accounts for this agent.
        </p>
        <ManualUploadModal agentId={agentData.id} />
      </div>

      <div className="space-y-3">
        <h2 className="text-xl font-medium">Whitelist management</h2>
        <p className="text-muted-foreground text-sm">
          Mark specific accounts as whitelisted so they will not be unfollowed during cycles.
        </p>
        <WhitelistToggle agentId={agentData.id} />
      </div>
    </div>
  )
}
