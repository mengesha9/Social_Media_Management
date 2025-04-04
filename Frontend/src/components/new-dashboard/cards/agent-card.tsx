"use client"

import { UserInfo } from "@/lib/database/user/getUserInfo"
import { cn } from "@/lib/utils"
import { mediaSlugs } from "@/new-src/constants/agents/types"
import { agentRoutes } from "@/new-src/constants/routes"
import { AgentTypes } from "@/new-src/new-actions/types"
import { ArrowRightIcon, Loader2, PencilIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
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
  status,
  agentId,
  userId,
  agents,
  agentStatus,
}: {
  user: UserInfo
  name: string
  platform: mediaSlugs
  status: "running" | "stopped"
  agentId?: string
  userId?: string
  agents?: AgentTypes.AgentSchema[]
  agentStatus?: AgentTypes.AgentStatusSchema
}) {
  const [isLoading, setIsLoading] = useState(false)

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
  }

  return (
    <div className="flex flex-col gap-4 items-start justify-between">
      <div className="flex flex-row justify-between items-start gap-4 h-fit w-full">
        <MediaIcon media={platform} color="#000000" width="64" height="64" />
        <AgentCardActions
          user={user}
          status={status}
          agentId={agentId}
          userId={userId}
          setIsLoading={setIsLoading}
          agents={agents}
          agentStatus={agentStatus}
        />
      </div>
      <div className="flex flex-row justify-between gap-4 w-full">
        <h3 className="text-2xl font-medium flex-1 truncate text-ellipsis">
          {name}
        </h3>
        <div
          className={cn(
            isLoading ? "bg-gray-50" : statusClasses[status].badgeBg,
            isLoading ? "border-gray-200" : statusClasses[status].border,
            "flex flex-row items-center gap-2 rounded-md px-[10px] py-[2px] border"
          )}
        >
          <div
            className={cn(
              isLoading ? "hidden" : statusClasses[status].bg,
              "w-[6px] h-[6px] rounded-full"
            )}
          />
          {isLoading ? (
            <span className="text-xs h-fit font-medium text-gray-600 flex flex-row items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Pending
            </span>
          ) : (
            <span
              className={cn(
                statusClasses[status].text,
                "text-xs font-medium h-fit"
              )}
            >
              {status === "running" ? "Running" : "Stopped"}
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
