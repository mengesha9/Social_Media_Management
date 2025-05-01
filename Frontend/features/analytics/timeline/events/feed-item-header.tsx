import { ActionInfo } from "@/types/agent"
import React from "react"

export default function FeedItemHeader({
  agentName,
  action,
}: {
  agentName: string
  action: ActionInfo
}) {
  const actionMessage = {
    post: {
      pending: "post",
      approved: "posted",
    },
    reply: {
      pending: "reply to",
      approved: "replied to",
    },
    like: {
      pending: "like",
      approved: "liked",
    },
    repost: {
      pending: "repost",
      approved: "reposted",
    },
  }[action.type]

  const formatTimeAgo = (date: Date) => {
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffSecs = Math.floor(diffMs / 1000)
    const diffMins = Math.floor(diffSecs / 60)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)
    const diffWeeks = Math.floor(diffDays / 7)

    if (diffWeeks > 0) {
      return `${diffWeeks} ${diffWeeks === 1 ? "week" : "weeks"} ago`
    } else if (diffDays > 0) {
      return `${diffDays} ${diffDays === 1 ? "day" : "days"} ago`
    } else if (diffHours > 0) {
      return `${diffHours}hrs ago`
    } else if (diffMins > 0) {
      return `${diffMins}m ago`
    } else {
      return "just now"
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1 text-xs">
        <p className="text-gray-500" suppressHydrationWarning>
          {formatTimeAgo(action.updatedAt)}
        </p>
      </div>
      <div className="flex items-center gap-1 text-sm">
        <p className="font-medium">{agentName}</p>
        <span className="text-gray-500">
          {action.status === "approved"
            ? `has ${actionMessage.approved}`
            : `wants to ${actionMessage.pending}`}
        </span>
      </div>
    </div>
  )
}
