"use client"

import { buttonVariants } from "@/components/ui/button"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { ActionInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { cn } from "@/utils/ui/utils"
import { TrendingDownIcon, TrendingUpIcon } from "lucide-react"
import Link from "next/link"

interface OverviewDataViewInnerProps {
  user: UserInfo<{ withAgents: true; withCredentials: true }>
  recentActions: { thisPeriod: ActionInfo[]; lastPeriod: ActionInfo[] }
  userWithAgents?: UserInfo<{ withAgents: true; withCredentials: true }> | null
  children?: React.ReactNode
}

export const OverviewDataViewClient = ({ user, recentActions, userWithAgents, children }: OverviewDataViewInnerProps) => {
  const { agentStatus } = useAgentStatus()

  let trendPercent =
    ((recentActions.thisPeriod.length - recentActions.lastPeriod.length) /
      recentActions.lastPeriod.length) *
    100

  if (isNaN(trendPercent)) {
    trendPercent = 0
  }
  if (!isFinite(trendPercent)) {
    trendPercent = 0
  }

  const activeAgents = agentStatus?.filter(agent => agent.status === "running").length || 0

  return (
    <div className="space-y-4">
      <div className="bg-card flex flex-col rounded-lg border">
        <div className="flex flex-col gap-2 p-3 md:gap-4 md:p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xl font-semibold">Overview</h2>
            {children && children}
          </div>
          <div className="bg-background-elevated flex flex-col gap-3 rounded-lg border p-4 pb-0 md:gap-4">
          <h3 className="text-lg font-medium">Total agents running</h3>
          <div className="flex flex-col gap-2">
            <h3 className="text-3xl font-semibold">{activeAgents}</h3>
          </div>

          <div className="-mx-4 flex flex-row justify-end border-t px-4 py-1 md:py-2">
            <Link
              href="/dashboard/agents"
              className={cn(
                buttonVariants({ variant: "link" }),
                "text-primary hover:text-primary-hover p-0 text-sm font-medium"
              )}
            >
              Go to agents
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-4">
          <div className="bg-background-elevated flex-1 rounded-lg border p-4">
            <h3 className="mb-4 text-sm font-medium">Total interactions</h3>
            <div className="flex flex-row items-end justify-between">
              <h3 className="text-3xl font-semibold">
                {recentActions.thisPeriod.length.toLocaleString()}
              </h3>
              <div className="flex flex-row items-center gap-1 rounded-lg border px-2 py-1">
                {trendPercent >= 0 ? (
                  <TrendingUpIcon className="text-success mb-[1px] h-3 w-3 stroke-[2.5]" />
                ) : (
                  <TrendingDownIcon className="text-destructive mb-[1px] h-3 w-3 stroke-[2.5]" />
                )}
                <p className="text-muted-foreground text-xs font-medium">
                  {trendPercent.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>
          {/* TODO: Add uptime and reliability */}
          <div className="bg-background-elevated flex-1 rounded-lg border p-4">
            <h3 className="mb-4 text-sm font-medium">Uptime and reliability</h3>
            <div className="flex flex-row items-end justify-between">
              <h3 className="text-3xl font-semibold">98.2%</h3>
              <div className="flex flex-row items-center gap-1 rounded-lg border px-2 py-1">
                <TrendingUpIcon className="text-success mb-[1px] h-3 w-3 stroke-[2.5]" />
                <p className="text-muted-foreground text-xs font-medium">1.2%</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </div>
  )
}
