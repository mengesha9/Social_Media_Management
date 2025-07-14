import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { actionsTable, InferSelectModel, TwitterActionData, TwitterCredentials } from "@squib/db"
import { format, formatDistanceToNow } from "date-fns"
import {
  ClockIcon,
  ExternalLinkIcon,
  HeartIcon,
  Loader2Icon,
  MessageSquarePlusIcon,
  MessageSquareQuoteIcon,
  MessagesSquareIcon,
  RepeatIcon,
  UserIcon,
  UsersIcon,
  XCircle,
} from "lucide-react"
import React, { useEffect, useState } from "react"
import FeedItemFooter from "./feed-item-footer"
import { AGENT_ACTION_CANCEL_URL } from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import { Button } from "@/components/ui/button"
import HoverArrow from "@/components/custom/hover-arrow"

const formatNumber = (number: number) => {
  if (number >= 1000000) {
    return (number / 1000000).toFixed(1) + "M"
  }
  if (number >= 1000) {
    return (number / 1000).toFixed(1) + "K"
  }
  return number.toLocaleString()
}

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
        <FeedItemContent action={action} />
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

function FeedItemContent({ action }: { action: InferSelectModel<typeof actionsTable> }) {
  const { agentData } = useAgentAnalytics()

  // for now we type this for only twitter, will change when we add linkedin
  const data = action.data as TwitterActionData

  if (data.type === "post") {
    return (
      <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
        <a
          href={`https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}`}
          target="_blank"
          className="group/arrow flex w-fit items-center gap-2 text-sm"
        >
          <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
            {(agentData.credentials?.data as TwitterCredentials).username?.charAt(0) || (
              <UserIcon className="size-4" />
            )}
          </div>
          <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
            {`@${(agentData.credentials?.data as TwitterCredentials).username}`}
            <HoverArrow overrideGroupName />
          </span>
        </a>
        <p className="w-full text-sm break-words whitespace-pre-wrap">{data.content.text}</p>
        {data.posted?.url && (
          <a
            href={
              data.posted?.url ||
              `https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}/status/${data.posted?.tweetId}`
            }
            target="_blank"
            className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
          >
            View on X
            <HoverArrow overrideGroupName />
          </a>
        )}
      </div>
    )
  }

  if (data.type === "repost" || data.type === "like") {
    const tweetData = data.type === "repost" ? data.repostedTweet : data.likedTweet
    return (
      <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
        <a
          href={`https://x.com/${tweetData.username}`}
          target="_blank"
          className="group/arrow flex w-fit items-center gap-2 text-sm"
        >
          {tweetData.userAvatar ? (
            <img src={tweetData.userAvatar} className="bg-muted h-8 w-8 rounded-full" />
          ) : (
            <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
              {tweetData.username?.charAt(0) || <UserIcon className="size-4" />}
            </div>
          )}
          <div className="flex flex-col">
            <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
              {`@${tweetData.username}`}
              <HoverArrow overrideGroupName />
            </span>

            {tweetData.userFollowers && (
              <span className="text-muted-foreground flex items-center gap-1 text-xs">
                <UsersIcon className="size-3" />
                {formatNumber(tweetData.userFollowers)}
              </span>
            )}
          </div>
        </a>
        <div className="flex flex-col gap-1">
          <p className="w-full text-sm break-words whitespace-pre-wrap">{tweetData.text}</p>
          <div className="flex items-center gap-2">
            {tweetData.photos.slice(0, 4).map((photo) => (
              <a
                key={photo.url}
                href={photo.url}
                target="_blank"
                className="group/photo group/photo relative flex items-center justify-center overflow-hidden rounded-md"
              >
                <div className="bg-foreground/50 absolute inset-0 z-10 flex items-center justify-center opacity-0 transition-opacity duration-75 group-hover/photo:opacity-100">
                  <ExternalLinkIcon className="text-background size-4" />
                </div>
                <img
                  src={photo.url}
                  className="z-0 h-24 w-24 rounded-md object-cover object-center"
                />
              </a>
            ))}
          </div>
        </div>
        <div className="text-muted-foreground flex items-center gap-4">
          {tweetData.replies && (
            <span className="text-muted-foreground flex items-center gap-1 text-xs">
              <MessagesSquareIcon className="size-3 text-blue-800 dark:text-blue-300" />
              {formatNumber(tweetData.replies)}
            </span>
          )}
          {tweetData.retweets && (
            <span className="text-muted-foreground flex items-center gap-1 text-xs">
              <RepeatIcon className="size-3 text-green-800 dark:text-green-300" />
              {formatNumber(tweetData.retweets)}
            </span>
          )}
          {tweetData.likes && (
            <span className="text-muted-foreground flex items-center gap-1 text-xs">
              <HeartIcon className="size-3 text-red-800 dark:text-red-300" />
              {formatNumber(tweetData.likes)}
            </span>
          )}
          {tweetData.id && (
            <a
              href={
                data.posted?.url ||
                `https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}/status/${data.posted?.tweetId}`
              }
              target="_blank"
              className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
            >
              View on X
              <HoverArrow overrideGroupName />
            </a>
          )}
        </div>
      </div>
    )
  }

  if (data.type === "quote" || data.type === "reply") {
    const tweetData = data.type === "quote" ? data.quotedTweet : data.replyingTo
    return (
      <div className="flex flex-col gap-2">
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          <a
            href={`https://x.com/${tweetData.username}`}
            target="_blank"
            className="group/arrow flex w-fit items-center gap-2 text-sm"
          >
            {tweetData.userAvatar ? (
              <img src={tweetData.userAvatar} className="bg-muted h-8 w-8 rounded-full" />
            ) : (
              <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
                {tweetData.username?.charAt(0) || <UserIcon className="size-4" />}
              </div>
            )}
            <div className="flex flex-col">
              <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
                {`@${tweetData.username}`}
                <HoverArrow overrideGroupName />
              </span>

              {tweetData.userFollowers && (
                <span className="text-muted-foreground flex items-center gap-1 text-xs">
                  <UsersIcon className="size-3" />
                  {formatNumber(tweetData.userFollowers)}
                </span>
              )}
            </div>
          </a>
          <div className="flex flex-col gap-1">
            <p className="w-full text-sm break-words whitespace-pre-wrap">{tweetData.text}</p>
            <div className="flex items-center gap-2">
              {tweetData.photos.slice(0, 4).map((photo) => (
                <a
                  key={photo.url}
                  href={photo.url}
                  target="_blank"
                  className="group/photo group/photo relative flex items-center justify-center overflow-hidden rounded-md"
                >
                  <div className="bg-foreground/50 absolute inset-0 z-10 flex items-center justify-center opacity-0 transition-opacity duration-75 group-hover/photo:opacity-100">
                    <ExternalLinkIcon className="text-background size-4" />
                  </div>
                  <img
                    src={photo.url}
                    className="z-0 h-24 w-24 rounded-md object-cover object-center"
                  />
                </a>
              ))}
            </div>
          </div>
          <div className="text-muted-foreground flex items-center gap-4">
            {tweetData.replies && (
              <span className="text-muted-foreground flex items-center gap-1 text-xs">
                <MessagesSquareIcon className="size-3 text-blue-800 dark:text-blue-300" />
                {tweetData.replies}
              </span>
            )}
            {tweetData.retweets && (
              <span className="text-muted-foreground flex items-center gap-1 text-xs">
                <RepeatIcon className="size-3 text-green-800 dark:text-green-300" />
                {formatNumber(tweetData.retweets)}
              </span>
            )}
            {tweetData.likes && (
              <span className="text-muted-foreground flex items-center gap-1 text-xs">
                <HeartIcon className="size-3 text-red-800 dark:text-red-300" />
                {formatNumber(tweetData.likes)}
              </span>
            )}
            {data.posted?.tweetId && (
              <a
                href={
                  data.posted?.url ||
                  `https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}/status/${data.posted?.tweetId}`
                }
                target="_blank"
                className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
              >
                View on X
                <HoverArrow overrideGroupName />
              </a>
            )}
          </div>
        </div>
        <span className="text-muted-foreground text-xs">
          {data.type === "quote" ? "And said" : "And replied with"}
        </span>
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          <a
            href={`https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}`}
            target="_blank"
            className="group/arrow flex w-fit items-center gap-2 text-sm"
          >
            <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
              {(agentData.credentials?.data as TwitterCredentials).username?.charAt(0) || (
                <UserIcon className="size-4" />
              )}
            </div>
            <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
              {`@${(agentData.credentials?.data as TwitterCredentials).username}`}
              <HoverArrow overrideGroupName />
            </span>
          </a>
          <p className="w-full text-sm break-words whitespace-pre-wrap">{data.content}</p>
          {data.posted && (
            <a
              href={`https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}/status/${data.posted?.tweetId}`}
              target="_blank"
              className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
            >
              View on X
              <HoverArrow overrideGroupName />
            </a>
          )}
        </div>
      </div>
    )
  }

  return null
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
