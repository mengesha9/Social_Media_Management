import Avatar from "@/components/interface/avatar/avatar"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import { AgentAction, PostActionData } from "@/lib/types/agent"
import React, { useEffect, useRef, useState } from "react"
import EventTimestamp from "./event-timestamp"
import styles from "../agent-activity.module.css"
import PostApprove from "./post-approve"

export default function PostEvent({
  action,
}: {
  action: AgentAction & { data: PostActionData }
}) {
  const {
    agentData,
    agentStatus,
    newActionId,
    setNewActionHeight,
    newActionHeight,
  } = useAgentAnalytics()
  const containerRef = useRef<HTMLDivElement>(null)
  const [isNewItem, setIsNewItem] = useState(newActionId === action.id)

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
        className={` transition-opacity duration-150 flex flex-col gap-2 flex-shrink-0 items-center`}
      >
        <Avatar
          initials={agentData.name[0].toUpperCase()}
          onlineStatus={!!agentStatus}
        />
        <div className="h-1/2 w-0.5 bg-border rounded-full" />
      </div>
      <div className={` transition-opacity duration-150 flex flex-col`}>
        <EventTimestamp createdAt={action.createdAt} />
        <div className="text-muted-foreground mb-2 flex gap-1">
          <span className="text-black font-medium">{agentData.name}</span>
          {action.status === "pending" && "wants to post"}
          {action.status === "approved" && "posted"}
          {action.status === "rejected" && "wanted to post, but was rejected"}
        </div>
        <div className="flex items-center gap-2 bg-slate-200 rounded-tl-none rounded-xl p-4">
          <p className="text-sm whitespace-pre-line">
            {action.data.postContent}
          </p>
        </div>
        <PostApprove action={action} />
      </div>
    </div>
  )
}
