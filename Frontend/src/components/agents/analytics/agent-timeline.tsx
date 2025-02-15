import Avatar from "@/components/interface/avatar/avatar"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import {
  format,
  formatDistanceToNow,
  isAfter,
  isToday,
  isYesterday,
  startOfDay,
  subDays,
  subHours,
  subMonths,
} from "date-fns"
import {  InfoIcon } from "lucide-react"
import { useState, useEffect, useRef, useCallback } from "react"
import AgentTimelineLoadingSkeleton from "./agent-timeline-skeleton"

interface Tweet {
  id: string
  createdAt: {
    seconds: number
    nanoseconds: number
  }
  metadata?: {
    twitterUsername: string
    agentName: string
    replyTo?: {
      content: string
    }
  }
  agentId?: string
  content?: string
  status?: "pending" | "approved" | "rejected" | "posted"
  tweetAuthor?: string
  tweetUrl?: string

  tweetId?: string
  tweetText?: string
  type?: "like" | "post" | "retweet" | "reply"
}

const TimeStamp = ({
  createdAt,
}: {
  createdAt: { seconds: number; nanoseconds: number }
}) => {
  const [, setUpdate] = useState(0)

  // Update the component every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setUpdate((prev) => prev + 1)
    }, 10000)

    return () => clearInterval(interval)
  }, [])

  const date = new Date(createdAt.seconds * 1000)

  if (isToday(date)) {
    return (
      <div className="relative w-fit group">
        <span className="text-sm text-muted-foreground group-hover:opacity-0 transition-opacity duration-200">
          {formatDistanceToNow(date, { addSuffix: true }).replace("about ", "")}
        </span>
        <span className="absolute text-sm text-muted-foreground bottom-0 left-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          {format(date, "h:mm a").toLowerCase()}
        </span>
      </div>
    )
  }

  return (
    <span className="text-sm text-muted-foreground">
      {format(date, "h:mm a").toLowerCase()}
    </span>
  )
}

export default function AgentTimeline({
  time,
}: {
  time: "1mo" | "14d" | "7d" | "24h"
}) {
  const { 
    data, 
    approveTweet, 
    rejectTweet, 
    actions,
    loadMoreActions,
    hasMoreActions,
    isLoadingMore 
  } = useAgentAnalytics()
  
  const observerTarget = useRef(null)

  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const [target] = entries
      if (target.isIntersecting && hasMoreActions && !isLoadingMore) {
        loadMoreActions()
      }
    },
    [hasMoreActions, isLoadingMore, loadMoreActions]
  )

  useEffect(() => {
    const element = observerTarget.current
    
    if (!element) return
    
    const observer = new IntersectionObserver(handleObserver, {
      threshold: 1.0,
    })

    observer.observe(element)

    return () => {
      if (element) observer.unobserve(element)
    }
  }, [handleObserver])

  if (!data) {
    return <AgentTimelineLoadingSkeleton />
  }


  if (actions.length === 0) {
    return (
      <Alert>
        <InfoIcon className="size-4" />

        <AlertTitle>No actions yet</AlertTitle>
        <AlertDescription>
          This agent has not made any actions yet, please come back later.
        </AlertDescription>
      </Alert>
    )
  }

  const getTimeFilteredData = () => {
    const now = new Date()
    let cutoffDate: Date

    switch (time) {
      case "24h":
        cutoffDate = subHours(now, 24)
        break
      case "7d":
        cutoffDate = subDays(now, 7)
        break
      case "14d":
        cutoffDate = subDays(now, 14)
        break
      case "1mo":
        cutoffDate = subMonths(now, 1)
        break
      default:
        cutoffDate = subMonths(now, 1)
    }

    return actions.filter((action: Tweet) =>
      isAfter(new Date(action.createdAt.seconds * 1000), cutoffDate)
    )
  }

  const filteredData = getTimeFilteredData()
  const sortedData = filteredData.sort(
    (a, b) => b.createdAt.seconds - a.createdAt.seconds
  )
  const groupedEvents = sortedData.reduce(
    (acc, tweet: Tweet) => {
      const date = startOfDay(
        new Date(tweet.createdAt.seconds * 1000)
      ).getTime()
      if (!acc[date]) {
        acc[date] = []
      }
      acc[date].push(tweet)
      return acc
    },
    {} as Record<number, Tweet[]>
  )

  const sortedDays = Object.keys(groupedEvents)
    .map(Number)
    .sort((a, b) => b - a)

  const formatDayHeader = (timestamp: number) => {
    const date = new Date(timestamp)
    if (isToday(date)) return "Today"
    if (isYesterday(date)) return "Yesterday"
    return format(date, "MMMM do")
  }

  return (
    <div className="flex flex-col gap-24">
      {sortedDays.map((day) => (
        <div key={day} className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-2xl flex-shrink-0">
              {formatDayHeader(day)}
            </h3>
            <div className="h-0.5 rounded-full bg-border w-full" />
          </div>
          <div className="flex flex-col gap-12">
            {groupedEvents[day].map((action: Tweet) => (
              <AgentTimelineEvent
                key={action.id}
                tweet={action}
                approveTweet={approveTweet}
                rejectTweet={rejectTweet}
                // @ts-ignore
                agentName={data.Character.ProfileData.Data.name}
              />
            ))}
          </div>
        </div>
      ))}
      
      {/* Loading indicator and observer target */}
      {hasMoreActions ? (
        <div
          ref={observerTarget}
          className="w-full py-4 flex justify-center"
        >
          {isLoadingMore ? (
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-muted-foreground">Loading more...</span>
            </div>
          ) : (
            <div className="h-4" /> // Invisible element for intersection observer
          )}
        </div>
      ) : actions.length > 0 && (
        <Alert className="mb-8">
          <InfoIcon className="size-4" />
          <AlertTitle>You've reached the end</AlertTitle>
          <AlertDescription>
            There are no more actions to load for this agent.
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}

const AgentTimelineEvent = ({
  tweet,
  approveTweet,
  rejectTweet,
  agentName,
}: {
  tweet: Tweet
  approveTweet: (tweetId: string) => void
  rejectTweet: (tweetId: string) => void
  agentName: string
}) => {
  const [isOperationLoading, setIsOperationLoading] = useState<
    "approve" | "reject" | null
  >(null)
  const [isRemoving, setIsRemoving] = useState(false)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    // Trigger entrance animation
    const timer = setTimeout(() => {
      setIsVisible(true)
    }, 50) // Small delay to ensure transition works

    return () => clearTimeout(timer)
  }, [])

  const handleApproveTweet = async () => {
    setIsOperationLoading("approve")
    await approveTweet(tweet.id)
    setIsOperationLoading(null)
  }

  const handleRejectTweet = async () => {
    setIsOperationLoading("reject")
    setIsRemoving(true)
    // Wait for animation to complete before actual rejection
    setTimeout(async () => {
      await rejectTweet(tweet.id)
      setIsOperationLoading(null)
    }, 400) // Match the animation duration
  }


  return (
    <div
      className={`flex gap-2 transition-all duration-[400ms] origin-top ${
        isRemoving
          ? "opacity-0 scale-95"
          : isVisible
          ? "opacity-100 scale-100"
          : "opacity-0 scale-95"
      }`}
      style={{
        transitionTimingFunction: isRemoving
          ? "ease-out"
          : "cubic-bezier(0.34, 1.56, 0.64, 1)",
        transitionDuration: isRemoving ? "400ms" : "600ms",
      }}
    >
      <div className="flex flex-col gap-2 flex-shrink-0 items-center">
        <Avatar className="w-14 h-14" fallback={agentName[0].toUpperCase()} />
        <div className="h-1/2 w-0.5 bg-border rounded-full" />
      </div>

      <div className="flex flex-col">
        <TimeStamp createdAt={tweet.createdAt} />
        <div className="text-muted-foreground mb-2 flex gap-1">
          <span className="text-black font-medium">{agentName}</span>{" "}
          {tweet.type === "like" && <span>liked</span>}
          {tweet.type === "retweet" && <span>retweeted</span>}
          {tweet.type === "reply" && <span>wants to reply with</span>}
          {tweet.type === "post" && (
            <>
              {tweet.status === "pending" && <span>wants to post</span>}
              {tweet.status === "approved" && <span>is posting</span>}
              {tweet.status === "posted" && <span>posted</span>}
            </>
          )}
        </div>
        <div>
          {tweet.type === "like" && (
            <OtherUserTweetTimelineObject
              otherTweetId={tweet.tweetId!}
              otherUserUsername={tweet.tweetAuthor!}
              content={tweet.tweetText!}
            />
          )}
          {tweet.type === "retweet" && (
            <OtherUserTweetTimelineObject
              otherTweetId={tweet.tweetId!}
              otherUserUsername={tweet.tweetAuthor!}
              content={tweet.tweetText!}
            />
          )}
          {tweet.type === "post" && (
            <AgentContentItem content={tweet.content!} />
          )}

          {tweet.type === "reply" && (
            <OtherUserTweetTimelineObject
              otherTweetId={tweet.tweetId!}
              otherUserUsername={tweet.tweetAuthor!}
              content={tweet.metadata?.replyTo?.content!}
              replyContent={tweet.content!}
            />
          )}

          {(tweet.type === "post" || tweet.type === "reply") &&
            tweet.status === "pending" && (
              <div className="flex items-center gap-2 mt-2">
                <Button
                  loading={isOperationLoading === "approve"}
                  disabled={isOperationLoading !== null}
                  onClick={handleApproveTweet}
                >
                  Accept
                </Button>
                <Button
                  loading={isOperationLoading === "reject"}
                  disabled={isOperationLoading !== null}
                  onClick={handleRejectTweet}
                  variant="outline"
                >
                  Reject
                </Button>
              </div>
            )}
        </div>
      </div>
    </div>
  )
}

const AgentContentItem = ({ content }: { content: string }) => {
  return (
    <div className="flex items-center gap-2 bg-slate-200 rounded-tl-none rounded-xl p-4">
      <p className="text-sm">{content}</p>
    </div>
  )
}

interface OtherUserTweetTimelineObject {
  otherTweetId: string
  otherUserUsername: string
  content: string
  replyContent?: string
}

const OtherUserTweetTimelineObject = ({
  otherTweetId,
  otherUserUsername,
  content,
  replyContent,
}: OtherUserTweetTimelineObject) => {
  return (
    <div className="flex gap-2 rounded-md shadow p-2 border flex-col">
      <a
        href={`https://x.com/${otherUserUsername}`}
        target="_blank"
        className="flex gap-2 items-center group"
      >
        <div className="w-8 h-8 rounded-full bg-muted-foreground" />

        <span className="text-sm font-medium group-hover:underline">
          @{otherUserUsername}
        </span>
      </a>
      <p className="text-sm">{content}</p>
      {replyContent && (
        <div className="mt-4">
          <AgentContentItem content={replyContent} />
        </div>
      )}
    </div>
  )
}
