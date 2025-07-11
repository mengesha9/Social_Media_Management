import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { actionsTable, InferSelectModel, TwitterActionData, TwitterPostData } from "@squib/db"
import { format, formatDistanceToNow } from "date-fns"
import {
  ClockIcon,
  HeartIcon,
  Loader2Icon,
  MessageSquarePlusIcon,
  MessageSquareQuoteIcon,
  MessagesSquareIcon,
  RepeatIcon,
  XCircle,
} from "lucide-react"
import React, { useEffect, useState } from "react"
import FeedItemFooter from "./feed-item-footer"
import { AGENT_ACTION_CANCEL_URL } from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import { Button } from "@/components/ui/button"

export default function FeedItem({ action }: { action: InferSelectModel<typeof actionsTable> }) {
  const { agentData } = useAgentAnalytics()

  const actionData = action.data as TwitterActionData

  return (
    <div className="hover:bg-accent/50 group flex gap-2 p-4">
      <div className="flex h-full flex-col items-center gap-2 pb-4">
        <div className="bg-background-secondary text-muted-foreground group-hover:text-foreground rounded border p-1.5">
          {actionData.type === "post" && <MessageSquarePlusIcon className="size-5" />}
          {actionData.type === "reply" && <MessagesSquareIcon className="size-5" />}
          {actionData.type === "repost" && <RepeatIcon className="size-5" />}
          {actionData.type === "like" && <HeartIcon className="size-5" />}
          {actionData.type === "quote" && <MessageSquareQuoteIcon className="size-5" />}
        </div>
        <div className="bg-muted-foreground/30 h-3/4 w-0.5 flex-grow rounded-full" />
      </div>
      <div className="flex flex-grow flex-col gap-2">
        <FeedItemHeader agentName={agentData.name} action={action} />
        {actionData.type === "post" && (
          <FeedItemContent
            disabled={action.status === "rejected"}
            post={{ content: actionData.content.text ?? "" }}
          />
        )}
        {actionData.type === "quote" && (
          <>
            <FeedItemContent
              disabled={action.status === "rejected"}
              post={{
                username: `@${actionData.quotedTweet?.username}`,
                content: actionData.quotedTweet?.text ?? "",
              }}
            />
            <p className="text-muted-foreground/80 text-sm">and say</p>
            <FeedItemContent
              disabled={action.status === "rejected"}
              post={{ content: actionData.content ?? "" }}
            />
          </>
        )}
        {actionData.type === "reply" && (
          <>
            <FeedItemContent
              disabled={action.status === "rejected"}
              post={{
                username: `@${actionData.replyingTo?.username}`,
                content: actionData.replyingTo.text ?? "",
              }}
            />
            <p className="text-muted-foreground/80 text-sm">with</p>
            <FeedItemContent
              disabled={action.status === "rejected"}
              post={{
                content: actionData.content ?? "",
              }}
            />
          </>
        )}
        {actionData.type === "like" && (
          <FeedItemContent
            disabled={action.status === "rejected"}
            post={{
              username: `@${actionData.likedTweet.username}`,
              content: actionData.likedTweet.text ?? "",
            }}
          />
        )}
        {actionData.type === "repost" && (
          <FeedItemContent
            disabled={action.status === "rejected"}
            post={{
              username: `@${actionData.repostedTweet.username}`,
              content: actionData.repostedTweet.text ?? "",
            }}
          />
        )}
        {action.status === "pending" && !action.rejectionReason && (
          <FeedItemFooter action={action} />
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
          <span className="font-medium">Rejection Reason:</span> {rejectionReason}
        </p>
      </div>
    </div>
  )
}

function FeedItemScheduled({ action }: { action: InferSelectModel<typeof actionsTable> }) {
  const { setActions } = useAgentAnalytics()
  const [isLoading, setIsLoading] = useState(false)

  const handleCancel = async () => {
    setIsLoading(true)
    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_CANCEL_URL(action.id), {
        method: "POST",
      })
      if (!res.ok) {
        toast({
          title: "Error",
          description: "Failed to cancel pending action",
        })
      }
      toast({
        title: "Success",
        description: "Pending action cancelled",
      })
      setActions((prev) => {
        const newActions = [...prev]
        const index = newActions.findIndex((action) => action.id === action.id)
        newActions[index].status = "pending"
        newActions[index].postAt = null
        return newActions
      })
    } catch (error) {
      console.error(error)
      toast({
        title: "Error",
        description: "Failed to cancel pending action",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="border-primary/30 bg-primary/10 rounded-md border p-3">
      <div className="flex items-center gap-2">
        <ClockIcon className="text-primary h-4 w-4 flex-shrink-0" />

        {action.postAt && action.postAt.getTime() > 0 ? (
          <p className="text-primary flex-grow text-xs">
            <span className="font-medium">Scheduled for:</span>{" "}
            {format(action.postAt, "MM/dd/yyyy hh:mm a")}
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

function FeedItemContent({
  post,
  disabled = false,
}: {
  post: {
    username?: string
    content: string
  }
  disabled?: boolean
}) {
  return (
    <div
      className={`bg-background-secondary flex flex-col gap-2 rounded-md border p-3 ${disabled ? "cursor-default opacity-50" : ""}`}
    >
      {post.username && <p className="text-xs">{post.username}</p>}
      <p className="w-full text-sm break-words whitespace-pre-wrap">{post.content}</p>
    </div>
  )
}

const getActionMessage = (action: InferSelectModel<typeof actionsTable>) => {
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
  }
  return actionMessage[action.type][
    action.status as keyof (typeof actionMessage)[typeof action.type]
  ]
}

const FeedItemHeader = ({
  agentName,
  action,
}: {
  agentName: string
  action: InferSelectModel<typeof actionsTable>
}) => {
  const [createdAt, setCreatedAt] = useState(action.createdAt)

  useEffect(() => {
    const interval = setInterval(() => {
      setCreatedAt(action.createdAt)
    }, 30000)
    return () => clearInterval(interval)
  }, [action.createdAt])

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-1 text-xs">
        <div className="group/time relative">
          <p
            className="text-muted-foreground pointer-events-none transition-opacity delay-100 duration-200 select-none group-hover/time:opacity-0 group-hover/time:delay-0"
            suppressHydrationWarning
          >
            {formatDistanceToNow(createdAt, { addSuffix: true }).replace("about ", "")}
          </p>
          <span className="text-muted-foreground absolute bottom-0 left-0 opacity-0 transition-opacity duration-200 group-hover/time:opacity-100 group-hover/time:delay-100">
            {format(createdAt, "h:mm a").toLowerCase()}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-1 text-sm">
        <p className="font-medium">{`${agentName}${action.status === "rejected" ? "'s" : ""}`}</p>
        <span className="text-muted-foreground">{getActionMessage(action)}</span>
      </div>
    </div>
  )
}
