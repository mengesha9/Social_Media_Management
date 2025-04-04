"use client"

import { useToast } from "@/hooks/use-toast"
import { deleteAgent, startAgent, stopAgent } from "@/new-src/new-actions/agent"
import { useController } from "@/new-src/store/use-controller"
import { UserData } from "@/new-src/utils/supabase/getUserData"
import {
  EllipsisVerticalIcon,
  Loader2,
  PlayCircleIcon,
  StopCircleIcon,
} from "lucide-react"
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
}: {
  user: UserData
  agentId?: string
  userId?: string
  status: "running" | "stopped"
}) {
  const controller = useController.getState()
  const { toast } = useToast()
  const [isDialogStopAgentOpen, setIsDialogStopAgentOpen] = useState(false)

  if (!agentId || !userId) {
    return null
  }

  const onDelete = async () => {
    if (controller.isOperationInProgress.status) {
      return
    }

    controller.setIsOperationInProgress(true, agentId)
    
    // Show progress toast
    const progressToast = toast({
      title: "Deleting agent...",
      description: "This may take a moment",
    })
    
    const response = await deleteAgent(userId, agentId)
    
    // Dismiss progress toast
    progressToast.dismiss()
    
    if (response.success) {
      toast({
        title: "Agent deleted",
        description: "Your agent has been successfully deleted",
        variant: "default",
      })
      controller.removeAgent(agentId)
    } else {
      toast({
        title: "Failed to delete agent",
        description: "There was an error deleting your agent. Please try again.",
        variant: "destructive",
      })
    }
    controller.setIsOperationInProgress(false, null)
  }

  const onStart = async () => {
    if (controller.isOperationInProgress.status) {
      return
    }

    controller.setIsOperationInProgress(true, agentId)
    
    // Show progress toast
    const progressToast = toast({
      title: "Starting agent...",
      description: "Your agent is being started. This may take a moment.",
    })

    const response = await startAgent(userId, agentId, user.agentLimit)
    
    // Dismiss progress toast
    progressToast.dismiss()

    if (response.maxReached) {
      setIsDialogStopAgentOpen(true)
      return
    } else if (response.success) {
      controller.updateAgentStatus(agentId, true)
      toast({
        title: "Agent started",
        description: "Your agent is now running and processing content",
        variant: "default",
      })
    } else {
      toast({
        title: "Failed to start agent",
        description: response.error || "There was an error starting your agent. Please try again.",
        variant: "destructive",
      })
    }
    controller.setIsOperationInProgress(false, null)
  }

  const onStop = async (agentId: string) => {
    if (controller.isOperationInProgress.status) {
      return
    }

    controller.setIsOperationInProgress(true, agentId)
    
    // Show progress toast
    const progressToast = toast({
      title: "Stopping agent...",
      description: "Your agent is being stopped. This may take a moment.",
    })

    const response = await stopAgent(userId, agentId)
    
    // Dismiss progress toast
    progressToast.dismiss()
    
    if (response.success) {
      controller.updateAgentStatus(agentId, false)
      toast({
        title: "Agent stopped",
        description: "Your agent has been successfully stopped",
        variant: "default",
      })
    } else {
      toast({
        title: "Failed to stop agent",
        description: response.error || "There was an error stopping your agent. Please try again.",
        variant: "destructive",
      })
    }
    controller.setIsOperationInProgress(false, null)
    setIsDialogStopAgentOpen(false)
  }

  return (
    <>
      <DialogStopAgent
        user={user}
        open={isDialogStopAgentOpen}
        onOpenChange={setIsDialogStopAgentOpen}
        runningAgents={controller.runningAgents}
        onStop={onStop}
        isLoading={controller.isOperationInProgress.agentId ?? undefined}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            disabled={controller.isOperationInProgress.status}
          >
            {controller.isOperationInProgress.status &&
            controller.isOperationInProgress.agentId === agentId ? (
              <Loader2 className="w-4 h-4 text-gray-500 animate-spin" />
            ) : (
              <EllipsisVerticalIcon className="w-4 h-4 text-gray-500" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="bottom" sideOffset={10}>
          <DeleteAction onDelete={onDelete} />
          {status === "running" ? (
            <DropdownMenuItem
              className="flex items-center gap-2 text-red-500 focus:bg-red-500/5 focus:text-red-600"
              onClick={() => onStop(agentId)}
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
