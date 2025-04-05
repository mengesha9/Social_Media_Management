"use client"

import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { AgentInfo } from "@/types/agent"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import {
  ChartBarIcon,
  EllipsisVerticalIcon,
  Loader2,
  PencilLineIcon,
  TrashIcon,
} from "lucide-react"
import { PlayIcon, StopIcon } from "@heroicons/react/24/outline"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { UserInfo } from "@/types/user"
import { deleteAgent } from "@/mutations/agent/deleteAgent"
import { toast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import FreeUserDialog from "@/features/accounts/marketing/free-user-dialog"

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
  const status = agentStatus.find((status) => status === agent.id)
    ? "running"
    : "stopped"

  const handleDelete = async () => {
    const { error } = await deleteAgent(agent.id)
    if (error) {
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
    router.refresh()
  }

  return (
    <div className="bg-background flex flex-col overflow-hidden rounded-md border">
      <div className="flex items-center px-4 py-3">
        <span className="text-sm font-medium">
          {`${agent.clients[0].charAt(0).toUpperCase()}${agent.clients[0].slice(1)} `}
          Agent
        </span>
      </div>
      <div className="bg-background -mx-px -mb-px flex flex-col rounded-md border p-4">
        <div className="flex flex-row items-start justify-between">
          <div className="flex flex-col gap-2">
            {agent.clients[0] === "twitter" && (
              <TwitterIcon className="h-8 w-8" />
            )}
            <div className="flex flex-col items-start gap-1">
              <h3 className="text-2xl font-medium">{agent.name}</h3>
              {statusLoading ? (
                <span className="text-muted-foreground bg-secondary flex items-center gap-1 rounded-md border px-1.75 py-0.75 text-xs">
                  Loading <Loader2 className="h-3.5 w-3.5 animate-spin" />
                </span>
              ) : status === "running" ? (
                <span className="text-success bg-success-background border-success-border flex items-center gap-1 rounded-md border px-1.75 py-0.75 text-xs">
                  Running <PlayIcon className="h-3.5 w-3.5" />
                </span>
              ) : (
                <span className="text-destructive bg-destructive-background border-destructive-border flex items-center gap-1 rounded-md border px-1.75 py-0.75 text-xs">
                  Stopped <StopIcon className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon">
                <EllipsisVerticalIcon className="text-muted-foreground h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="bottom" sideOffset={10}>
              {user.plan === "free" ? (
                <DropdownMenuItem asChild>
                  <span className="!text-success pointer-events-none flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm opacity-50 transition-colors duration-75">
                    Start agent <PlayIcon className="!text-success h-4 w-4" />
                  </span>
                </DropdownMenuItem>
              ) : statusLoading ? (
                <DropdownMenuItem asChild>
                  <span className="!text-muted-foreground pointer-events-none flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm opacity-50 transition-colors duration-75">
                    Agent loading
                    <Loader2 className="h-4 w-4 animate-spin" />
                  </span>
                </DropdownMenuItem>
              ) : status === "running" ? (
                <DropdownMenuItem asChild>
                  <span
                    onClick={() => handleStopAgent(agent.id)}
                    className="!text-destructive flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm transition-colors duration-75"
                  >
                    Stop agent
                    <StopIcon className="!text-destructive h-4 w-4" />
                  </span>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem asChild>
                  <span
                    onClick={() => handleStartAgent(agent.id)}
                    className="!text-success flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm transition-colors duration-75"
                  >
                    Start agent <PlayIcon className="!text-success h-4 w-4" />
                  </span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild>
                <span className="flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm transition-colors duration-75">
                  Modify agent <PencilLineIcon className="h-4 w-4" />
                </span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <button
                  onClick={handleDelete}
                  disabled={statusLoading}
                  className="hover:!bg-destructive-background text-destructive flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm font-medium transition-colors duration-75 disabled:pointer-events-none disabled:cursor-default disabled:opacity-50"
                >
                  Delete agent{" "}
                  {statusLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <TrashIcon className="h-4 w-4" />
                  )}
                </button>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-2">
          <Button variant="outline">
            Analytics <ChartBarIcon className="h-4 w-4" />
          </Button>
          {user.plan === "free" ? (
            <FreeUserDialog>
              <Button loading={statusLoading}>
                Start agent <PlayIcon className="h-4 w-4" />
              </Button>
            </FreeUserDialog>
          ) : status === "running" ? (
            <Button loading={statusLoading}>
              Stop agent <StopIcon className="h-4 w-4" />
            </Button>
          ) : (
            <Button loading={statusLoading}>
              Start agent <PlayIcon className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
