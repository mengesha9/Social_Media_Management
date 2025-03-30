import Avatar from "@/components/interface/avatar/avatar"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import { AgentAction, ReplyActionData } from "@/lib/types/agent"
import { getTwitterProfileImageUrl } from "@/lib/utils/twitter-utils"
import React, { useState } from "react"
import EventTimestamp from "./event-timestamp"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import DisabledActionButtons from "./disabled-action-buttons"

export default function ReplyEvent({
  action,
}: {
  action: AgentAction & { data: ReplyActionData }
}) {
  const [isRejecting, setIsRejecting] = useState(false)
  const [isLoading, setIsLoading] = useState<"approve" | "reject" | null>(null)
  const { agentData, agentStatus, handleApproveItem, handleRejectItem } =
    useAgentAnalytics()

  const handleApprove = async () => {
    setIsLoading("approve")
    await new Promise((resolve) => setTimeout(resolve, 1000))
    await handleApproveItem(action.id)
    setIsLoading(null)
  }

  const handleReject = async () => {
    setIsLoading("reject")
    await new Promise((resolve) => setTimeout(resolve, 1000))
    await handleRejectItem(action.id)
    setIsLoading(null)
  }

  return (
    <div className="flex gap-2">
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
          {action.status === "pending" && "wants to reply to"}
          {action.status === "approved" && "replied to"}
          {action.status === "rejected" &&
            "wanted to reply to, but was rejected"}
        </div>
        <div className="flex gap-2 rounded-md shadow p-2 border flex-col">
          <a
            href={`https://x.com/${action.data.postAuthorId}`}
            target="_blank"
            className="flex gap-2 items-center group"
          >
            <Avatar
              initials={action.data.postAuthorId[0].toUpperCase()}
              onlineStatus={null}
              src={getTwitterProfileImageUrl(action.data.postAuthorId)}
            />

            <span className="text-sm font-medium group-hover:underline">
              @{action.data.postAuthorId}
            </span>
          </a>
          <p className="text-sm">{action.data.postContent}</p>
          <div className="flex items-center gap-2 bg-slate-200 rounded-tl-none rounded-xl p-4">
            <p className="text-sm">{action.data.replyContent}</p>
          </div>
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
                    <Input placeholder="Reason for rejection" />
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
