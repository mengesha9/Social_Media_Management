import Avatar from "@/components/interface/avatar/avatar"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import { AgentAction, ReplyActionData } from "@/lib/types/agent"
import { getTwitterProfileImageUrl } from "@/lib/utils/twitter-utils"
import React, { useEffect, useMemo, useRef, useState } from "react"
import EventTimestamp from "./event-timestamp"
import styles from "../agent-activity.module.css"
import PostApprove from "./post-approve"
import { limitConsecutiveNewlines } from "./post-event"

export default function ReplyEvent({
  action,
}: {
  action: AgentAction & { data: ReplyActionData }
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

  const processedContent = useMemo(
    () => limitConsecutiveNewlines(action.data.postContent),
    [action.data.postContent]
  )

  const processedPostContent = useMemo(
    () => limitConsecutiveNewlines(action.data.replyContent),
    [action.data.replyContent]
  )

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
        className={`transition-opacity duration-150 flex flex-col gap-2 flex-shrink-0 items-center`}
      >
        <Avatar
          initials={agentData.name[0].toUpperCase()}
          onlineStatus={!!agentStatus}
        />
        <div className="h-1/2 w-0.5 bg-border rounded-full" />
      </div>
      <div className={`transition-opacity duration-150 flex flex-col`}>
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
            className="flex gap-2 items-center group w-fit"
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
          <p className="text-sm">{processedContent}</p>
          <div className="flex items-center gap-2 bg-slate-200 rounded-tl-none rounded-xl p-4">
            <p className="text-sm">{processedPostContent}</p>
          </div>
        </div>
        <PostApprove action={action} />
      </div>
    </div>
  )
}
