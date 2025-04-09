"use client"
import { format, formatDistanceToNow, isToday } from "date-fns"
import React, { useEffect, useState } from "react"

export default function EventTimestamp({ createdAt }: { createdAt: Date }) {
  const [, setUpdate] = useState(0)

  // Update the component every 10 seconds
  useEffect(() => {
    if (isToday(createdAt)) {
      const interval = setInterval(() => {
        setUpdate((prev) => prev + 1)
      }, 10000)
      return () => clearInterval(interval)
    }
  }, [createdAt])

  if (isToday(createdAt)) {
    return (
      <div className="relative w-fit group">
        <span
          suppressHydrationWarning
          className="text-sm text-muted-foreground group-hover:opacity-0 transition-opacity duration-200"
        >
          {formatDistanceToNow(createdAt, { addSuffix: true }).replace(
            "about ",
            ""
          )}
        </span>
        <span
          suppressHydrationWarning
          className="absolute text-sm text-muted-foreground bottom-0 left-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        >
          {format(createdAt, "h:mm a").toLowerCase()}
        </span>
      </div>
    )
  }

  return (
    <span className="text-sm text-muted-foreground" suppressHydrationWarning>
      {format(createdAt, "h:mm a").toLowerCase()}
    </span>
  )
}
