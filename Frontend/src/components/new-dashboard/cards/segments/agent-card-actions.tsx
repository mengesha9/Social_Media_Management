"use client"

import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"
import {
  startAgent,
  stopAgent,
} from "@/new-src/actions/client/utils/data-fetching"
import { buildTypes } from "@/new-src/constants/agents/build-types"
import {
  ChevronRightIcon,
  EllipsisVerticalIcon,
  PlayCircleIcon,
  StopCircleIcon,
  Trash2Icon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import MediaIcon from "../../media/media-icon"
import { Button } from "../../ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu"

export function AgentCardActions({
  agentId,
  userId,
  status,
}: {
  agentId?: string
  userId?: string
  status: "running" | "stopped"
}) {
  const { toast } = useToast()
  const router = useRouter()

  if (!agentId || !userId) {
    return null
  }

  const onDelete = () => {
    console.log("delete")
  }

  const onClone = () => {
    console.log("clone")
  }

  const onStart = async () => {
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
        variant: "destructive"
      })
    }
  }

  const onStop = async () => {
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
        variant: "destructive"
      })
    }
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
        <DropdownMenuSeparator />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <DropdownMenuItem
              className="flex items-center justify-between"
              onClick={onClone}
            >
              <span>Clone</span>
              <ChevronRightIcon className="w-4 h-4" />
            </DropdownMenuItem>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" sideOffset={18} align="start">
            {Object.entries(buildTypes).map(([key, buildType]) => (
              <DropdownMenuItem
                key={key}
                disabled={!buildType.released}
                className={cn(
                  "flex items-center justify-between",
                  buildType.released ? "cursor-pointer" : "cursor-not-allowed"
                )}
              >
                <div className="flex items-center gap-2">
                  <MediaIcon
                    media={buildType.slug}
                    color={buildType.released ? "#111827" : "#6b7280"}
                    width={16}
                    height={16}
                  />
                  <span>{buildType.name}</span>
                </div>
                {!buildType.released && (
                  <div className="border border-gray-200 rounded-md px-1 py-0.5 flex items-center gap-1">
                    <span className="text-xs">Coming Soon</span>
                  </div>
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenuSeparator />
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
