"use client"

import { useToast } from "@/hooks/use-toast"
import {
  deleteAgent,
  startAgent,
  stopAgent,
} from "@/new-src/actions/client/agents"
import {
  EllipsisVerticalIcon,
  PlayCircleIcon,
  StopCircleIcon,
  Trash2Icon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { Button } from "../../ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu"

export function AgentCardActions({
  agentId,
  userId,
  status,
  setIsLoading,
}: {
  agentId?: string
  userId?: string
  status: "running" | "stopped"
  setIsLoading: (isLoading: boolean) => void
}) {
  const { toast } = useToast()
  const router = useRouter()

  if (!agentId || !userId) {
    return null
  }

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
    const response = await startAgent(userId, agentId)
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
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon">
          <EllipsisVerticalIcon className="w-4 h-4 text-gray-500" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="bottom" sideOffset={10}>
        <DropdownMenuItem
          className="flex items-center gap-2 text-red-500 focus:bg-red-500/5 focus:text-red-600"
          onClick={onDelete}
        >
          <Trash2Icon className="w-4 h-4" />
          <span>Delete</span>
        </DropdownMenuItem>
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
  )
}
