"use client"

import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { trpc } from "@/lib/trpc/react"
import { toast } from "@/utils/toast"
import { ClockIcon, XIcon } from "lucide-react"
import { useRouter } from "next/navigation"

interface AgentPendingSettingsBannerProps {
  agentId: string
  agentStatus: "running" | "stopped" | "starting"
}

export function AgentPendingSettingsBanner({
  agentId,
  agentStatus,
}: AgentPendingSettingsBannerProps) {
  const router = useRouter()
  const utils = trpc.useUtils()

  const { data: pendingSettings, isLoading } = trpc.agentSettings.getPendingSettings.useQuery(
    {
      agentId,
    },
    {
      refetchInterval: 2000, // Poll every 2 seconds to check for changes
    },
  )

  const cancelMutation = trpc.agentSettings.cancelPendingSettings.useMutation({
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Pending settings cancelled",
        variant: "success",
      })
      utils.agentSettings.getPendingSettings.invalidate({ agentId })
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to cancel pending settings",
        variant: "destructive",
      })
    },
  })

  const applyNowMutation = trpc.agentSettings.applyPendingSettingsNow.useMutation({
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Settings applied. Agent is restarting...",
        variant: "success",
      })
      utils.agentSettings.getPendingSettings.invalidate({ agentId })
      router.refresh()
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to apply settings",
        variant: "destructive",
      })
    },
  })

  if (isLoading || !pendingSettings || pendingSettings.length === 0) {
    return null
  }

  return (
    <Alert className="mb-3 border-orange-500/50 bg-orange-500/10">
      <div className="flex items-start gap-3">
        <ClockIcon className="mt-0.5 size-4 flex-shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {pendingSettings.length} setting{pendingSettings.length > 1 ? "s" : ""} queued
            </p>
            <p className="text-muted-foreground text-xs">Will apply on next agent start</p>
          </div>
          <div className="flex flex-shrink-0 gap-2">
            {agentStatus === "running" && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => applyNowMutation.mutate({ agentId })}
                disabled={applyNowMutation.isPending}
                className="h-8 text-xs whitespace-nowrap"
              >
                Apply Now
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => cancelMutation.mutate({ agentId })}
              disabled={cancelMutation.isPending}
              className="h-8 w-8 p-0"
            >
              <XIcon className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </Alert>
  )
}
