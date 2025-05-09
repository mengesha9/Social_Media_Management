"use client"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { PlayIcon, StopIcon } from "@heroicons/react/24/outline"
import { Loader2, PencilLineIcon } from "lucide-react"
import React from "react"
import FreeUserDialog from "../../accounts/marketing/free-user-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import MaxAgentsDialog from "../../accounts/marketing/max-agents-dialog"
import HourlyUserDialog from "../../accounts/marketing/hourly-user-dialog"
import Link from "next/link"

export default function AnalyticsHeader() {
  const { agentData, user } = useAgentAnalytics()
  const { agentStatus, handleStartAgent, handleStopAgent, isLoading } =
    useAgentStatus()

  const statusLoading = isLoading === "all" || isLoading.includes(agentData.id)
  const isRunning = !!agentStatus.find((status) => status === agentData.id)
  const isWithinTimeWindow =
    new Date().getHours() >= 9 && new Date().getHours() <= 17
  const isUnderAgentLimit = agentStatus.length < user.agentLimit

  return (
    <div className="flex flex-col gap-4">
      <div className="mb-8 flex items-start justify-between lg:items-center">
        <div className="flex gap-2 max-lg:flex-col max-lg:items-start lg:items-center">
          <h1 className="text-2xl font-semibold">{agentData.name}</h1>
          {statusLoading ? (
            <span className="text-muted-foreground bg-secondary flex items-center gap-1 rounded-md border px-1.75 py-0.75 text-xs">
              Loading <Loader2 className="h-3.5 w-3.5 animate-spin" />
            </span>
          ) : isRunning ? (
            <span className="text-success bg-success-background border-success-border flex items-center gap-1 rounded-md border px-1.75 py-0.75 text-xs">
              Running <PlayIcon className="h-3.5 w-3.5" />
            </span>
          ) : (
            <span className="text-destructive bg-destructive-background border-destructive-border flex items-center gap-1 rounded-md border px-1.75 py-0.75 text-xs">
              Stopped <StopIcon className="h-3.5 w-3.5" />
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 items-center gap-2 sm:flex">
          {user.plan === "free" && (
            <FreeUserDialog
              title="Free users cannot start agents"
              message="To start your agent, you have to upgrade from the free plan."
            >
              <Button loading={statusLoading}>
                Start agent <PlayIcon className="h-4 w-4" />
              </Button>
            </FreeUserDialog>
          )}
          {user.plan === "hourly" && !isWithinTimeWindow && (
            <HourlyUserDialog
              title="Outside Operating Hours"
              message="Your hourly plan only allows agent usage between 9am-5pm. Upgrade to a monthly plan for 24/7 access and additional features."
            >
              <Button loading={statusLoading}>
                Start agent <PlayIcon className="h-4 w-4" />
              </Button>
            </HourlyUserDialog>
          )}
          {user.plan === "hourly" && !isUnderAgentLimit && (
            <MaxAgentsDialog plan={user.plan}>
              {isRunning ? (
                <Button
                  loading={statusLoading}
                  onClick={() => handleStopAgent(agentData.id)}
                >
                  Stop agent <StopIcon className="h-4 w-4" />
                </Button>
              ) : (
                <MaxAgentsDialog plan={user.plan}>
                  <Button loading={statusLoading}>
                    Start agent <PlayIcon className="h-4 w-4" />
                  </Button>
                </MaxAgentsDialog>
              )}
            </MaxAgentsDialog>
          )}
          {user.plan === "hourly" &&
            isUnderAgentLimit &&
            isWithinTimeWindow &&
            (isRunning ? (
              <Button
                loading={statusLoading}
                onClick={() => handleStopAgent(agentData.id)}
              >
                Stop agent <StopIcon className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                loading={statusLoading}
                onClick={() => handleStartAgent(agentData.id)}
              >
                Start agent <PlayIcon className="h-4 w-4" />
              </Button>
            ))}
          {user.plan === "monthly" && !isUnderAgentLimit && (
            <>
              {isRunning ? (
                <Button
                  loading={statusLoading}
                  onClick={() => handleStopAgent(agentData.id)}
                >
                  Stop agent <StopIcon className="h-4 w-4" />
                </Button>
              ) : (
                <MaxAgentsDialog plan={user.plan}>
                  <Button loading={statusLoading}>
                    Start agent <PlayIcon className="h-4 w-4" />
                  </Button>
                </MaxAgentsDialog>
              )}
            </>
          )}
          {user.plan === "monthly" && isUnderAgentLimit && (
            <>
              {isRunning ? (
                <Button
                  loading={statusLoading}
                  onClick={() => handleStopAgent(agentData.id)}
                >
                  Stop agent <StopIcon className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  loading={statusLoading}
                  onClick={() => handleStartAgent(agentData.id)}
                >
                  Start agent <PlayIcon className="h-4 w-4" />
                </Button>
              )}
            </>
          )}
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
