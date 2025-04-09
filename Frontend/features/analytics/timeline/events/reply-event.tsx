import { useAgentAnalytics } from "@/context/analytics-provider"
import { ActionInfo } from "@/types/agent"
import React, { useEffect, useMemo, useRef, useState } from "react"
import EventTimestamp from "./event-timestamp"
import styles from "@/styles/agent-activity.module.css"
import PostApprove from "./post-approve"
import { limitConsecutiveNewlines } from "./post-event"
import { Avatar } from "@/components/ui/avatar"
import { AvatarFallback } from "@/components/ui/avatar"
import { UserIcon } from "lucide-react"

export default function ReplyEvent({ action }: { action: ActionInfo }) {
  const { agentData, newActionId, setNewActionHeight, newActionHeight } =
    useAgentAnalytics()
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
    () => limitConsecutiveNewlines(action.data.postContent || ""),
    [action.data.postContent]
  )

  const processedPostContent = useMemo(
    () => limitConsecutiveNewlines(action.data.replyContent || ""),
    [action.data.replyContent]
  )

  return (
    <div
      ref={isNewItem ? containerRef : null}
      className={`flex gap-2 rounded-xl border border-transparent px-6 py-2.5 ${isNewItem && styles.newTimelineItem} ${newActionId !== null && !isNewItem && styles.shiftTimelineItemDown}`}
      style={
        {
          "--new-action-height": `${(newActionHeight || 0) + 32}px`,
        } as React.CSSProperties
      }
    >
      <div
        className={`flex flex-shrink-0 flex-col items-center gap-2 transition-opacity duration-150`}
      >
        <Avatar className="h-10 w-10">
          <AvatarFallback>
            {agentData.name?.[0].toUpperCase() || <UserIcon />}
          </AvatarFallback>
        </Avatar>
        <div className="bg-border h-1/2 w-0.5 rounded-full" />
      </div>
      <div className={`flex flex-col transition-opacity duration-150`}>
        <EventTimestamp createdAt={action.createdAt} />
        <div className="text-muted-foreground mb-2 flex gap-1">
          <span className="font-medium text-black">{agentData.name}</span>
          {action.status === "pending" && "wants to reply to"}
          {action.status === "approved" && "replied to"}
          {action.status === "rejected" &&
            "wanted to reply to, but was rejected"}
        </div>
        <div className="flex flex-col gap-2 rounded-md border p-2 shadow">
          <a
            href={`https://x.com/${action.data.tweet.username}`}
            target="_blank"
            className="group flex w-fit items-center gap-2"
          >
            {/* <Avatar
              initials={action.data.postAuthorId[0].toUpperCase()}
              onlineStatus={null}
              src={getTwitterProfileImageUrl(action.data.postAuthorId)}
            /> */}

            <span className="text-sm font-medium group-hover:underline">
              @{action.data.tweet.username}
            </span>
          </a>
          <p className="text-sm">{processedContent}</p>
          <div className="flex items-center gap-2 rounded-xl rounded-tl-none bg-slate-200 p-4">
            <p className="text-sm">{processedPostContent}</p>
          </div>
        </div>
        <PostApprove action={action} />
      </div>
    </div>
  )
}
