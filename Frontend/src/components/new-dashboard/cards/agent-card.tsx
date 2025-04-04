"use client"

import { cn } from "@/lib/utils"
import { mediaSlugs } from "@/new-src/constants/agents/types"
import { agentRoutes } from "@/new-src/constants/routes"
import { AgentTypes } from "@/new-src/new-actions/types"
import { useController } from "@/new-src/store/use-controller"
import { UserData } from "@/new-src/utils/supabase/getUserData"
import { ArrowRightIcon, Loader2, PencilIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import MediaIcon from "../media/media-icon"
import { Button } from "../ui/button"
import { AgentCardActions } from "./segments/agent-card-actions"

export default function AgentCard({
  children,
  platform,
}: {
  children: React.ReactNode
  platform: mediaSlugs
}) {
  return (
    <div className="flex flex-col bg-white border border-gray-200 rounded-md overflow-hidden">
      <div className="flex items-center px-4 py-3">
        <span className="text-sm font-medium text-gray-900">
          {platform
            ? platform.charAt(0).toUpperCase() + platform.slice(1)
            : "X"}{" "}
          Agent
        </span>
      </div>
      <div className="-mx-[1px] -mb-[1px] bg-white border border-gray-200 rounded-md p-4 flex flex-col gap-12">
        {children}
      </div>
    </div>
  )
}

export function AgentCardHeader({
  user,
  name,
  platform,
  agentId,
  userId,
  status,
  initialAgents,
  initialAgentStatus,
}: {
  user: UserData
  name: string
  platform: mediaSlugs
  agentId?: string
  userId?: string
  status: "running" | "stopped"
  initialAgents: AgentTypes.AgentSchema[]
  initialAgentStatus: AgentTypes.AgentStatusSchema
}) {
  const [agentStatus, setAgentStatus] = useState(status)
  const controller = useController()
  const { setInitialData, agentStatus: controllerAgentStatus } = controller

  useEffect(() => {
    if (controllerAgentStatus[agentId ?? ""]) {
      setAgentStatus("running")
    } else {
      setAgentStatus("stopped")
    }
  }, [controllerAgentStatus, agentId])

  useEffect(() => {
    setAgentStatus(status)
  }, [status])

  useEffect(() => {
    if (initialAgents.length > 0 && initialAgentStatus) {
      setInitialData(initialAgents, initialAgentStatus)
    }
  }, [initialAgents, initialAgentStatus, setInitialData])

  const statusClasses = {
    running: {
      border: "border-green-600/20",
      badgeBg: "bg-green-600/10",
      bg: "bg-green-600",
      text: "text-green-600",
    },
    stopped: {
      border: "border-red-600/20",
      badgeBg: "bg-red-600/10",
      bg: "bg-red-600",
      text: "text-red-600",
    },
    pending: {
      border: "border-gray-200",
      badgeBg: "bg-gray-50",
      bg: "hidden",
      text: "text-gray-600",
    },
  }

  return (
    <div className="flex flex-col gap-4 items-start justify-between">
      <div className="flex flex-row justify-between items-start gap-4 h-fit w-full">
        <MediaIcon media={platform} color="#000000" width="64" height="64" />
        <AgentCardActions
          user={user}
          status={agentStatus}
          agentId={agentId}
          userId={userId}
        />
      </div>
      <div className="flex flex-row justify-between gap-4 w-full">
        <h3 className="text-2xl font-medium flex-1 truncate text-ellipsis">
          {name}
        </h3>
        <div
          className={cn(
            controller.isOperationInProgress.status &&
              controller.isOperationInProgress.agentId === agentId
              ? cn(statusClasses.pending.badgeBg, statusClasses.pending.border)
              : cn(
                  statusClasses[agentStatus].badgeBg,
                  statusClasses[agentStatus].border
                ),
            "flex flex-row items-center gap-2 rounded-md px-[10px] py-[2px] border"
          )}
        >
          <div
            className={cn(
              controller.isOperationInProgress.status &&
                controller.isOperationInProgress.agentId === agentId
                ? statusClasses.pending.bg
                : statusClasses[agentStatus].bg,
              "w-[6px] h-[6px] rounded-full"
            )}
          />
          {controller.isOperationInProgress.status &&
          controller.isOperationInProgress.agentId === agentId ? (
            <span className="text-xs h-fit font-medium text-gray-600 flex flex-row items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Pending
            </span>
          ) : (
            <span
              className={cn(
                statusClasses[agentStatus].text,
                "text-xs font-medium h-fit"
              )}
            >
              {agentStatus === "running" ? "Running" : "Stopped"}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

export function AgentCardFooter({ agentId }: { agentId: string }) {
  const router = useRouter()

  const onModify = () => {
    router.push(agentRoutes(agentId).modify)
  }

  return (
    <div className="flex flex-row items-center gap-3">
      <Button
        variant="outline"
        className="flex-1 flex flex-row items-center gap-2"
        onClick={onModify}
      >
        <PencilIcon className="w-4 h-4" />
        <span>Modify</span>
      </Button>
      <Button
        className="flex-1 flex flex-row items-center gap-2"
        onClick={() => {
          router.push(agentRoutes(agentId).analytics)
        }}
      >
        <span>View Analytics</span>
        <ArrowRightIcon className="w-4 h-4" />
      </Button>
    </div>
  )
}
