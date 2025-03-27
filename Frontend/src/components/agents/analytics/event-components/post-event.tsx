import Avatar from "@/components/interface/avatar/avatar"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import { AgentAction, PostActionData } from "@/lib/types/agent"
import React, { useEffect, useRef, useState } from "react"
import EventTimestamp from "./event-timestamp"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import DisabledActionButtons from "./disabled-action-buttons"
import styles from "../timeline-styles.module.css"

export default function PostEvent({
  action,
}: {
  action: AgentAction & { data: PostActionData }
}) {
  const [isRejecting, setIsRejecting] = useState(false)
  const [isLoading, setIsLoading] = useState<"approve" | "reject" | null>(null)
  const {
    agentData,
    agentStatus,
    handleApproveItem,
    handleRejectItem,
    newActionId,
    setNewActionHeight,
    newActionHeight,
  } = useAgentAnalytics()
  const fieldValueRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [isNewItem, setIsNewItem] = useState(newActionId === action.id)

  const handleApprove = async () => {
    setIsLoading("approve")
    await new Promise((resolve) => setTimeout(resolve, 1000))
    await handleApproveItem(action.id)
    setIsLoading(null)
  }

  const handleReject = async () => {
    setIsLoading("reject")
    await new Promise((resolve) => setTimeout(resolve, 1000))
    await handleRejectItem(action.id, fieldValueRef.current?.value || "")
    setIsLoading(null)
  }

  useEffect(() => {
    if (containerRef.current) {
      setNewActionHeight(containerRef.current.clientHeight)
    }
  }, [containerRef.current])

  useEffect(() => {
    if (isNewItem) {
      setTimeout(() => {
        setIsNewItem(false)
      }, 3500)
    }
  }, [isNewItem])

  return (
    <div
      ref={isNewItem ? containerRef : null}
      className={`flex gap-2 rounded-xl px-6 py-2.5 border border-transparent ${isNewItem && styles.newTimelineItem} ${newActionId !== null && !isNewItem && styles.shiftTimelineItemDown}`}
      style={
        {
          "--new-action-height": `${(newActionHeight || 0) + 32}px`,
        } as React.CSSProperties
      }
    >
      <div
        className={`${isLoading && "opacity-50"} transition-opacity duration-150 flex flex-col gap-2 flex-shrink-0 items-center`}
      >
        <Avatar
          initials={agentData.name[0].toUpperCase()}
          onlineStatus={!!agentStatus}
        />
        <div className="h-1/2 w-0.5 bg-border rounded-full" />
      </div>
      <div
        className={`${isLoading && "opacity-50"} transition-opacity duration-150 flex flex-col`}
      >
        <EventTimestamp createdAt={action.createdAt} />
        <div className="text-muted-foreground mb-2 flex gap-1">
          <span className="text-black font-medium">{agentData.name}</span>
          {action.status === "pending" && "wants to post"}
          {action.status === "approved" && "posted"}
          {action.status === "rejected" && "wanted to post, but was rejected"}
        </div>
        <div className="flex items-center gap-2 bg-slate-200 rounded-tl-none rounded-xl p-4">
          <p className="text-sm">{action.data.postContent}</p>
        </div>
        {action.status === "pending" &&
          (!agentStatus || agentStatus === "loading" ? (
            <DisabledActionButtons />
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex gap-2 mt-2">
                <Button
                  disabled={isRejecting || isLoading === "reject"}
                  loading={isLoading === "approve"}
                  onClick={handleApprove}
                >
                  Approve
                </Button>
                <Button
                  disabled={isRejecting || isLoading === "approve"}
                  variant="outline"
                  onClick={() => setIsRejecting(true)}
                >
                  Reject
                </Button>
              </div>
              {isRejecting && (
                <div className="flex gap-2 items-end">
                  <div className="flex flex-col gap-1">
                    <Label>Reason for rejection (Optional)</Label>
                    <Input
                      ref={fieldValueRef}
                      placeholder="Reason for rejection"
                    />
                  </div>
                  <Button
                    loading={isLoading === "reject"}
                    onClick={handleReject}
                  >
                    Reject
                  </Button>
                </div>
              )}
            </div>
          ))}
      </div>
    </div>
  )
}
