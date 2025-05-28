"use client"

import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { toast } from "@/utils/toast"
import { deleteAgent } from "@/mutations/agent/deleteAgent"
import { AgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { PlayIcon, StopIcon } from "@heroicons/react/24/outline"
import {
  ChartBarIcon,
  EllipsisVerticalIcon,
  Loader2,
  PencilLineIcon,
  TrashIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import StatusBadge from "./status-badge"
import StartStopDialog from "../start-stop-dialog"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { AGENT_API_DELETE_URL } from "@/constants/api"

export default function AgentCard({
  agent,
  user,
}: {
  agent: AgentInfo
  user: UserInfo
}) {
  const {
    agentStatus,
    isLoading,
    handleStartAgent,
    handleStopAgent,
    handleUserChangedAgentList,
  } = useAgentStatus()
  const router = useRouter()

  const statusLoading = isLoading === "all" || isLoading.includes(agent.id)
  const isRunning = !!agentStatus.find((status) => status === agent.id)

  // is local time is between 9am and 5pm
  const isWithinTimeWindow =
    new Date().getHours() >= 9 && new Date().getHours() <= 17
  const isUnderAgentLimit = agentStatus.length < user.agentLimit

  const handleDelete = async () => {
    const res = await fetchWithAuthClient(AGENT_API_DELETE_URL(agent.id), {
      method: "DELETE",
    })
    if (res.status !== 204 && res.status !== 200) {
      const error = await res.text()
      toast({
        title: "Error deleting agent",
        description: error,
        variant: "destructive",
      })
      return
    }
    toast({
      title: "Agent deleted",
      description: "Agent deleted successfully",
    })
    handleUserChangedAgentList()
    setTimeout(() => {
      router.refresh()
    }, 1000)
  }

  const isTwitterClient = agent.plugins.includes("@elizaos/plugin-twitter")

  return (
    <div className="dark:bg-background-elevated bg-background flex flex-col overflow-hidden rounded-md border">
      <div className="flex items-center px-3.5 py-2 xl:px-4 xl:py-3">
        <span className="animate-fade-in text-sm font-medium">
          {isTwitterClient && "Twitter"}
          Agent
        </span>
      </div>
      <div className="bg-dark-elevated -mx-px -mb-px flex flex-col rounded-md border p-3.5 xl:p-4">
        <div className="flex flex-row items-start justify-between">
          <div className="flex flex-col gap-1.5 xl:gap-2">
            <div className="bg-background dark:bg-background-secondary flex w-fit items-center justify-center rounded-md border p-1.5 xl:p-2">
              {isTwitterClient && (
                <TwitterIcon className="animate-fade-in text-foreground dark:text-muted-foreground h-5.5 w-5.5 xl:h-7 xl:w-7" />
              )}
            </div>
            <div className="flex flex-col items-start gap-1.5 xl:gap-2">
              <h3 className="animate-fade-in text-xl font-medium xl:text-2xl">
                {agent.name}
              </h3>
              <StatusBadge
                status={
                  statusLoading ? "loading" : isRunning ? "running" : "stopped"
                }
              />
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon">
                <EllipsisVerticalIcon className="text-muted-foreground h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="bottom" sideOffset={10}>
              {user.plan === "free" && <DisabledDropdownStartButton />}
              {user.plan === "hourly" &&
                isWithinTimeWindow &&
                isUnderAgentLimit && (
                  <FunctionalDropdownStartStopButtons
                    statusLoading={statusLoading}
                    isRunning={isRunning}
                    handleStartAgent={() => handleStartAgent(agent.id)}
                    handleStopAgent={() => handleStopAgent(agent.id)}
                  />
                )}
              {user.plan === "hourly" && !isWithinTimeWindow && (
                <DisabledDropdownStartButton />
              )}
              {user.plan === "hourly" && !isUnderAgentLimit && (
                <DisabledDropdownStartButton />
              )}
              {user.plan === "monthly" &&
                agentStatus.length >= user.agentLimit && (
                  <DisabledDropdownStartButton />
                )}
              {user.plan === "monthly" &&
                agentStatus.length < user.agentLimit && (
                  <FunctionalDropdownStartStopButtons
                    statusLoading={statusLoading}
                    isRunning={isRunning}
                    handleStartAgent={() => handleStartAgent(agent.id)}
                    handleStopAgent={() => handleStopAgent(agent.id)}
                  />
                )}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <button
                  onClick={handleDelete}
                  disabled={statusLoading}
                  className="hover:!bg-destructive-background group text-destructive flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm font-medium transition-colors duration-75 disabled:pointer-events-none disabled:cursor-default disabled:opacity-50"
                >
                  Delete agent
                  {statusLoading ? (
                    <Loader2 className="text-destructive h-4 w-4 animate-spin" />
                  ) : (
                    <TrashIcon className="text-destructive h-4 w-4" />
                  )}
                </button>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-2 xl:grid-cols-2">
          <Link
            className={buttonVariants({ variant: "outline" })}
            href={`/dashboard/agents/${agent.id}/analytics`}
          >
            Analytics <ChartBarIcon className="h-4 w-4" />
          </Link>
          <StartStopDialog user={user} agent={agent} size="default" />
        </div>
      </div>
    </div>
  )
}

const DisabledDropdownStartButton = () => {
  return (
    <DropdownMenuItem asChild>
      <span className="!text-success pointer-events-none flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm opacity-50 transition-colors duration-75">
        Start agent <PlayIcon className="!text-success h-4 w-4" />
      </span>
    </DropdownMenuItem>
  )
}

const FunctionalDropdownStartStopButtons = ({
  statusLoading,
  isRunning,
  handleStartAgent,
  handleStopAgent,
}: {
  statusLoading: boolean
  isRunning: boolean
  handleStartAgent: () => void
  handleStopAgent: () => void
}) => {
  if (statusLoading) {
    return (
      <DropdownMenuItem asChild>
        <span className="!text-muted-foreground pointer-events-none flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm opacity-50 transition-colors duration-75">
          Agent loading
          <Loader2 className="h-4 w-4 animate-spin" />
        </span>
      </DropdownMenuItem>
    )
  } else if (isRunning) {
    return (
      <DropdownMenuItem asChild>
        <span
          onClick={handleStopAgent}
          className="!text-destructive flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm transition-colors duration-75"
        >
          Stop agent
          <StopIcon className="!text-destructive h-4 w-4" />
        </span>
      </DropdownMenuItem>
    )
  } else {
    return (
      <DropdownMenuItem asChild>
        <span
          onClick={handleStartAgent}
          className="!text-success flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm transition-colors duration-75"
        >
          Start agent <PlayIcon className="!text-success h-4 w-4" />
        </span>
      </DropdownMenuItem>
    )
  }
}
