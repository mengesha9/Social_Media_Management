"use client"

import { useToast } from "@/hooks/use-toast"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { deleteAgent, startAgent, stopAgent } from "@/new-src/new-actions/agent"
import { AgentTypes } from "@/new-src/new-actions/types"
import {
  EllipsisVerticalIcon,
  PlayCircleIcon,
  StopCircleIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Button } from "../../ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu"
import DeleteAction from "./ui/delete-action"
import DialogStopAgent from "./ui/dialog-stop-agent"

export function AgentCardActions({
  user,
  agentId,
  userId,
  status,
  setIsLoading,
  agents,
  agentStatus,
}: {
  user: UserInfo
  agentId?: string
  userId?: string
  status: "running" | "stopped"
  setIsLoading: (isLoading: boolean) => void
  agents?: AgentTypes.AgentSchema[]
  agentStatus?: AgentTypes.AgentStatusSchema
}) {
  console.log(user)

  const { toast } = useToast()
  const router = useRouter()
  const [isDialogStopAgentOpen, setIsDialogStopAgentOpen] = useState(false)

  if (!agentId || !userId) {
    return null
  }

  const runningAgents = agents?.filter(
    (agent) => agentStatus?.[agent.id] === true
  )
  const totalRunningAgents = runningAgents?.length
  const runningAgentsArray = agents?.filter((agent) =>
    runningAgents?.some((runningAgent) => runningAgent.id === agent.id)
  )

  const onDelete = async () => {
    setIsLoading(true)
    const response = await deleteAgent(userId, agentId)
    if (response.success) {
      toast({
        title: "Agent deleted",
        description: "Agent deleted successfully",
      })

      // Always do client-side refresh as fallback
      router.refresh()
    } else {
      toast({
        title: "Error deleting agent",
        description: "Please try again later",
        variant: "destructive",
      })
    }
    setIsLoading(false)
  }

  const onStart = async () => {
    setIsLoading(true)
    if (totalRunningAgents && totalRunningAgents >= user.agentLimit) {
      setIsDialogStopAgentOpen(true)
      setIsLoading(false)
      return
    }
    const response = await startAgent(
      userId,
      agentId,
      agentStatus as AgentTypes.AgentStatusSchema,
      user.agentLimit
    )

    if (response.success) {
      toast({
        title: "Agent started",
        description: "Agent started successfully",
      })

      // Always do client-side refresh as fallback
      router.refresh()
    } else {
      toast({
        title: "Error starting agent",
        description: response.error || "Please try again later",
        variant: "destructive",
      })
    }
    setIsLoading(false)
  }

  const onStop = async () => {
    setIsLoading(true)
    const response = await stopAgent(userId, agentId)
    if (response.success) {
      toast({
        title: "Agent stopped",
        description: "Agent stopped successfully",
      })

      // Always do client-side refresh as fallback
      router.refresh()
    } else {
      toast({
        title: "Error stopping agent",
        description: response.error || "Please try again later",
        variant: "destructive",
      })
    }
    setIsLoading(false)
  }

  return (
    <>
      <DialogStopAgent
        user={user}
        open={isDialogStopAgentOpen}
        onOpenChange={setIsDialogStopAgentOpen}
        runningAgents={runningAgentsArray || []}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon">
            <EllipsisVerticalIcon className="w-4 h-4 text-gray-500" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="bottom" sideOffset={10}>
          <DeleteAction onDelete={onDelete} />
          {status === "running" ? (
            <DropdownMenuItem
              className="flex items-center gap-2 text-red-500 focus:bg-red-500/5 focus:text-red-600"
              onClick={onStop}
            >
              <StopCircleIcon className="w-4 h-4" />
              <span>Stop</span>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              className="flex items-center gap-2 text-green-600 focus:bg-green-600/5 focus:text-green-700"
              onClick={onStart}
            >
              <PlayCircleIcon className="w-4 h-4" />
              <span>Start</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
