import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { ActionInfo } from "@/types/agent"
import React, { useEffect, useRef, useState } from "react"
import FeedItemHeader from "./feed-item-header"
import FeedItemContent from "./feed-item-content"
import { Loader2Icon, XCircle } from "lucide-react"
import FeedItemFooter from "./feed-item-footer"
import { format } from "date-fns"
import { ClockIcon } from "@heroicons/react/24/outline"
import { Button } from "@/components/ui/button"
import styles from "@/styles/agent-activity.module.css"

export default function FeedItem({ action }: { action: ActionInfo }) {
  const { agentData, newActionId, setNewActionHeight, newActionHeight } =
    useAgentAnalytics()
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) {
      console.log("No container ref")
      return
    }

    if (newActionId === action.id) {
      console.log(
        "Setting new action height",
        containerRef.current.scrollHeight
      )
      setNewActionHeight(containerRef.current.scrollHeight)
    }
  }, [newActionId, setNewActionHeight])

  const isNewAction = newActionId !== null ? newActionId === action.id : null

  if (action.type === "quote") {
    // TODO: Fix this
    return null
  }

  return (
    <div
      className={`${isNewAction === true ? `${styles.timelineItem} border-primary/50 bg-primary/10` : "border-transparent bg-transparent"} rounded-lg border p-2 transition-colors delay-500 duration-500 ${isNewAction === false && styles.timelineItemToMove} flex gap-4`}
      style={
        {
          "--new-action-height": `${newActionHeight || 0}px`,
        } as React.CSSProperties
      }
      ref={containerRef}
    >
      <div className="flex w-fit flex-col items-center gap-4 pt-1">
        <div className="flex h-6 w-6 items-center justify-center">
          <TwitterIcon className="h-6 w-6" />
        </div>
        <div className="bg-muted-foreground/30 min-h-2 w-px flex-1 rounded-full" />
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <FeedItemHeader action={action} agentName={agentData.name} />
        {action.type === "post" && (
          <FeedItemContent
            disabled={action.status === "rejected"}
            post={{
              content: action.data.postContent ?? "",
            }}
          />
        )}

        {action.type === "reply" && (
          <>
            <FeedItemContent
              disabled={action.status === "rejected"}
              post={{
                username: `@${action.data.tweet.username}`,
                content: action.data.tweet.text ?? "",
              }}
            />
            <p className="text-muted-foreground/80 text-sm">with</p>
            <FeedItemContent
              disabled={action.status === "rejected"}
              post={{
                content: action.data.replyContent ?? "",
              }}
            />
          </>
        )}
        {(action.type === "like" || action.type === "repost") && (
          <FeedItemContent
            disabled={action.status === "rejected"}
            post={{
              username: `@${action.data.tweet.username}`,
              content: action.data.tweet.text ?? "",
            }}
          />
        )}
        {action.status === "pending" && !action.rejectionReason && (
          <FeedItemFooter actionId={action.id} action={action} />
        )}
        {action.status === "rejected" && action.rejectionReason && (
          <FeedItemRejected rejectionReason={action.rejectionReason} />
        )}
        {action.status === "scheduled" && <FeedItemScheduled action={action} />}
      </div>
    </div>
  )
}

function FeedItemRejected({ rejectionReason }: { rejectionReason: string }) {
  return (
    <div className="border-warning-border/30 bg-warning-background/50 rounded-md border p-3">
      <div className="flex items-center gap-2">
        <XCircle className="text-warning/80 h-4 w-4" />
        <p className="text-warning/80 text-xs">
          <span className="font-medium">Rejection Reason:</span>{" "}
          {rejectionReason}
        </p>
      </div>
    </div>
  )
}

function FeedItemScheduled({ action }: { action: ActionInfo }) {
  const { handleCancelPendingAction } = useAgentAnalytics()
  const [isLoading, setIsLoading] = useState(false)

  const handleCancel = async () => {
    setIsLoading(true)
    await handleCancelPendingAction(action.id)
    setIsLoading(false)
  }

  let postAtDate = action.postAt

  if (typeof postAtDate === "string") {
    postAtDate = new Date(postAtDate)
  }

  return (
    <div className="border-primary/30 bg-primary/10 rounded-md border p-3">
      <div className="flex items-center gap-2">
        <ClockIcon className="text-primary h-4 w-4 flex-shrink-0" />

        {postAtDate && postAtDate.getTime() > 0 ? (
          <p className="text-primary flex-grow text-xs">
            <span className="font-medium">Scheduled for:</span>{" "}
            {format(postAtDate, "MM/dd/yyyy hh:mm a")}
          </p>
        ) : (
          <p className="text-primary flex flex-grow items-center gap-2 text-xs">
            <span className="font-medium">Scheduled for:</span>{" "}
            <Loader2Icon className="h-4 w-4 animate-spin" />
          </p>
        )}
        <Button
          variant="destructive-outline"
          className="w-fit flex-shrink-0"
          size="sm"
          onClick={handleCancel}
          loading={isLoading}
        >
          <XCircle className="h-4 w-4" />
          Cancel
        </Button>
      </div>
    </div>
  )
}
