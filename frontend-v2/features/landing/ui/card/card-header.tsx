"use client"

import { ChatBubbleLeftIcon, HeartIcon } from "@heroicons/react/24/outline"
import React from "react"

const CardHeader = ({
  timestamp,
  agentName,
  type,
}: {
  timestamp: string
  agentName: string
  type: "reply-request" | "like-reaction" | "reply-reaction"
}) => {
  const reaction = (reaction: "like" | "reply") => {
    switch (reaction) {
      case "like":
        return <HeartIcon className="inline h-4 w-4" />
      case "reply":
        return <ChatBubbleLeftIcon className="inline h-4 w-4" />
    }
  }

  const convertedTimestamp = () => {
    const timeDifference = Date.now() - new Date(timestamp).getTime()
    const seconds = Math.floor(timeDifference / 1000)
    const minutes = Math.floor(seconds / 60)
    const hours = Math.floor(minutes / 60)
    const days = Math.floor(hours / 24)

    if (seconds < 60) return `${seconds}s ago`
    if (minutes < 60) return `${minutes}m ago`
    if (hours < 24) return `${hours}h ago`
    return `${days}d ago`
  }

  const actionMessage = {
    "reply-request": "wants to reply to",
    "like-reaction": <>added reaction {reaction("like")} to</>,
    "reply-reaction": "replied to",
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="text-muted-foreground text-xs font-light">
        {convertedTimestamp()}
      </span>
      <p className="text-muted-foreground text-xs font-normal">
        <span className="text-foreground text-sm font-medium">{agentName}</span>{" "}
        {actionMessage[type]}
      </p>
    </div>
  )
}

export default CardHeader
