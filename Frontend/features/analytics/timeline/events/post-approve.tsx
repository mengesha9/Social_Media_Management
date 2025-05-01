"use client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { ActionInfo } from "@/types/agent"
import { XCircleIcon } from "@heroicons/react/24/outline"
import React, { useRef, useState } from "react"

export default function PostApprove({ action }: { action: ActionInfo }) {
  const [isRejecting, setIsRejecting] = useState(false)
  const [isApproving, setIsApproving] = useState(false)
  const [isLoading, setIsLoading] = useState<"approve" | "reject" | null>(null)
  const { handleApproveItem, handleRejectItem } = useAgentAnalytics()
  const fieldValueRef = useRef<HTMLInputElement>(null)
  const { agentStatus } = useAgentStatus()
  const isRunning = !!agentStatus.find((status) => status === action.agentId)

  const handleApprove = async (postAt: Date | "instant" | "auto") => {
    setIsLoading("approve")

    await handleApproveItem(action.id, postAt)

    setIsLoading(null)
  }

  const handleReject = async () => {
    setIsLoading("reject")
    await handleRejectItem(action.id, fieldValueRef.current?.value || "")
    setIsLoading(null)
  }
  if (!isRunning) {
    return <DisabledActionButtons />
  }
  if (action.status === "rejected" && action.rejectionReason) {
    return (
      <p className="text-muted-foreground mt-1 ml-2 flex items-center gap-1 text-sm">
        <XCircleIcon className="h-5 w-5" />
        {action.rejectionReason}
      </p>
    )
  }
  if (action.status === "pending") {
    return (
      <div className="flex flex-col gap-2">
        <div className="mt-2 flex gap-2">
          <Button
            disabled={isRejecting || isLoading === "reject"}
            loading={isLoading === "approve"}
            onClick={() => setIsApproving(!isApproving)}
          >
            {isApproving ? "Cancel" : "Approve"}
          </Button>
          <Button
            disabled={isApproving || isLoading === "approve"}
            variant="outline"
            onClick={() => setIsRejecting(!isRejecting)}
          >
            {isRejecting ? "Cancel" : "Reject"}
          </Button>
        </div>
        {isRejecting && (
          <>
            <Separator className="my-2" />
            <div className="flex items-end gap-2">
              <div className="flex flex-col gap-1">
                <Label>Reason for rejection (Optional)</Label>
                <Input ref={fieldValueRef} placeholder="Reason for rejection" />
              </div>
              <Button
                loading={isLoading === "reject"}
                onClick={handleReject}
                variant="outline"
              >
                Reject
              </Button>
            </div>
          </>
        )}
        {isApproving && (
          <>
            <Separator className="my-2" />
            <div className="flex items-end gap-2">
              <Button
                variant="outline"
                onClick={() => handleApprove("instant")}
              >
                Post now
              </Button>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    onClick={() => handleApprove("auto")}
                  >
                    Post later
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>
                    Our algorithm will post this at the best time for your
                    audience
                  </p>
                </TooltipContent>
              </Tooltip>

              <Button
                variant="outline"
                onClick={() =>
                  handleApprove(new Date(Date.now() + 2 * 60 * 1000))
                }
              >
                Post at a specific time
              </Button>
            </div>
          </>
        )}
      </div>
    )
  }
  return null
}

const DisabledActionButtons = () => {
  return (
    <div className="flex flex-col gap-2">
      <div className="mt-2 flex gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button disabled>Approve</Button>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>Your agent must be running to approve or reject actions</p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button disabled variant="outline">
                Reject
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>Your agent must be running to approve or reject actions</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}
