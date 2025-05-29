import { ActionInfo } from "@/types/agent"
import { format, formatDistanceToNow } from "date-fns"
import { useEffect, useState } from "react"

export default function FeedItemHeader({
  agentName,
  action,
}: {
  agentName: string
  action: ActionInfo
}) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_, setUpdate] = useState(0)
  const actionMessage = {
    post: {
      pending: "wants to post",
      rejected: "post was rejected",
      approved: "posted",
      scheduled: "is scheduled to post",
    },
    reply: {
      pending: "wants to reply",
      rejected: "reply was rejected",
      approved: "replied",
      scheduled: "is scheduled to reply",
    },
    like: {
      pending: "wants to like",
      rejected: "like was rejected",
      approved: "liked",
      scheduled: "is scheduled to like",
    },
    repost: {
      pending: "wants to repost",
      rejected: "repost was rejected",
      approved: "reposted",
      scheduled: "is scheduled to repost",
    },
    quote: {
      pending: "wants to quote",
      rejected: "quote was rejected",
      approved: "quoted",
      scheduled: "is scheduled to quote",
    },
  }[action.type]

  useEffect(() => {
    let interval: NodeJS.Timeout
    if (new Date(action.updatedAt).getTime() > Date.now() - 3600000) {
      interval = setInterval(() => {
        setUpdate((prev) => prev + 1)
      }, 30000)
    }
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1 text-xs">
        <div className="group relative">
          <p
            className="text-muted-foreground pointer-events-none transition-opacity delay-100 duration-200 select-none group-hover:opacity-0 group-hover:delay-0"
            suppressHydrationWarning
          >
            {formatDistanceToNow(action.createdAt, { addSuffix: true }).replace(
              "about ",
              ""
            )}
          </p>
          <span className="text-muted-foreground absolute bottom-0 left-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-hover:delay-100">
            {format(action.createdAt, "h:mm a").toLowerCase()}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-1 text-sm">
        <p className="font-medium">{`${agentName}${action.status === "rejected" ? "'s" : ""}`}</p>
        <span className="text-muted-foreground">
          {actionMessage[action.status]}
        </span>
      </div>
    </div>
  )
}
