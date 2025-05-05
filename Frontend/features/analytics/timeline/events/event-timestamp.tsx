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
      <div className="group relative w-fit">
        <span
          suppressHydrationWarning
          className="text-muted-foreground text-sm transition-opacity duration-200 group-hover:opacity-0"
        >
          {formatDistanceToNow(createdAt, { addSuffix: true }).replace(
            "about ",
            ""
          )}
        </span>
        <span
          suppressHydrationWarning
          className="text-muted-foreground absolute bottom-0 left-0 text-sm opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        >
          {format(createdAt, "h:mm a").toLowerCase()}
        </span>
      </div>
    )
  }

  return (
    <span className="text-muted-foreground text-sm" suppressHydrationWarning>
      {format(createdAt, "h:mm a").toLowerCase()}
    </span>
  )
}
