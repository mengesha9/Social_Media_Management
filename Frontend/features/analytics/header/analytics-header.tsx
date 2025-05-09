"use client"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { PencilLineIcon } from "lucide-react"
import React from "react"
import { Button, buttonVariants } from "@/components/ui/button"
import Link from "next/link"
import StatusBadge from "@/features/agent/agent-card/status-badge"
import StartStopDialog from "@/features/agent/start-stop-dialog"
import { Skeleton } from "@/components/ui/skeleton"

export default function AnalyticsHeader() {
  const { agentData, user } = useAgentAnalytics()
  const { agentStatus, isLoading } = useAgentStatus()

  const statusLoading = isLoading === "all" || isLoading.includes(agentData.id)
  const isRunning = !!agentStatus.find((status) => status === agentData.id)

  return (
    <div className="flex flex-col gap-4">
      <div className="mb-8 flex items-start justify-between lg:items-center">
        <div className="flex gap-2 max-lg:flex-col max-lg:items-start lg:items-center">
          <h1 className="text-2xl font-semibold">{agentData.name}</h1>
          <StatusBadge
            status={
              statusLoading ? "loading" : isRunning ? "running" : "stopped"
            }
          />
        </div>
        <div className="grid grid-cols-1 items-center gap-2 sm:flex">
          <StartStopDialog user={user} agent={agentData} />
          <Link
            href={`/dashboard/agents/build?agentId=${agentData.id}`}
            className={buttonVariants({
              variant: "outline",
            })}
          >
            Modify agent <PencilLineIcon className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}

export function AnalyticsHeaderSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="mb-8 flex items-start justify-between lg:items-center">
        <div className="flex gap-2 max-lg:flex-col max-lg:items-start lg:items-center">
          <h1 className="text-2xl font-semibold">
            <Skeleton className="h-8 w-32" />
          </h1>
          <StatusBadge status="loading" />
        </div>
        <div className="grid grid-cols-1 items-center gap-2 sm:flex">
          <Button variant="outline" loading={true}>
            <div className="h-4 w-4" /> Start agent
          </Button>
          <Button variant="outline" loading={true}>
            <div className="h-4 w-4" /> Modify agent
          </Button>
        </div>
      </div>
    </div>
  )
}
