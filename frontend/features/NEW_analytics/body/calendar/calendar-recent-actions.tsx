"use client"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { toast } from "@/utils/toast"
import {
  actionsTable,
  InferSelectModel,
  TwitterPostData,
  TwitterReplyData,
  TwitterQuoteData,
} from "@squib/db"
import { trackContentInteraction } from "@/lib/posthog-product-events"
import { format } from "date-fns"
import { CalendarIcon, XIcon, ZapOffIcon, RefreshCwIcon } from "lucide-react"
import { useState, useEffect, useCallback } from "react"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import CalendarAICreatePost from "./calendar-ai-create-post"
import CalendarAutoScheduler from "./calendar-auto-scheduler"
import { scheduleCalendarEntry, rejectCalendarEntry } from "@/fetches/calendar"

export default function CalendarRecentActions() {
  const {
    calendarData,
    fetchPendingActions,
    loadMorePendingActions,
    refreshCalendarData,
    updateActionStatus,
    agentData,
    refreshAgentData,
  } = useAgentAnalytics()

  // Initialize pending actions on mount and when agent changes
  // The ref guard in fetchPendingActions prevents duplicate simultaneous calls
  useEffect(() => {
    fetchPendingActions(0, false)
  }, [fetchPendingActions])

  // Auto-load more when running low on pending actions
  useEffect(() => {
    if (
      calendarData.pendingActions.length < 5 &&
      calendarData.hasMorePending &&
      !calendarData.isCalendarLoading
    ) {
      loadMorePendingActions()
    }
  }, [
    calendarData.pendingActions.length,
    calendarData.hasMorePending,
    calendarData.isCalendarLoading,
    loadMorePendingActions,
  ])

  // Manual refresh function
  const handleRefresh = useCallback(async () => {
    // Refresh both calendar data and agent status
    await Promise.all([
      refreshCalendarData(),
      refreshAgentData()
    ])
  }, [refreshCalendarData, refreshAgentData])

  // Listen for actions being cancelled and returned to pending
  useEffect(() => {
    const handleActionCancelled = (event: CustomEvent) => {
      const { actionId, newStatus } = event.detail

      if (newStatus === "pending") {
        // Refresh the pending actions to include the newly cancelled action
        handleRefresh()
      }
    }

    window.addEventListener("calendar-action-cancelled", handleActionCancelled as EventListener)

    return () => {
      window.removeEventListener(
        "calendar-action-cancelled",
        handleActionCancelled as EventListener,
      )
    }
  }, [handleRefresh])

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto">
      <div className="flex-shrink-0">
        <CalendarAutoScheduler />
      </div>

      <div className="flex-shrink-0">
        <CalendarAICreatePost />
      </div>

      <div className="bg-card flex min-h-[400px] flex-1 flex-col rounded-lg border">
        <div className="flex flex-shrink-0 items-center justify-between border-b px-4 py-3">
          <div>
            <h3 className="text-base font-semibold">Actions to Schedule</h3>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Schedule pending actions to your calendar ({calendarData.totalPendingCount} total
              pending)
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={calendarData.isCalendarLoading}
            className="h-8 w-8 p-0"
          >
            <RefreshCwIcon
              className={`h-4 w-4 ${calendarData.isCalendarLoading ? "animate-spin" : ""}`}
            />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {calendarData.isCalendarLoading ? (
            <div className="flex h-full min-h-[300px] flex-col items-center justify-center p-6 text-center">
              <RefreshCwIcon className="text-muted-foreground mb-3 h-6 w-6 animate-spin" />
              <p className="text-muted-foreground mb-1 text-sm font-medium">
                Loading pending actions...
              </p>
            </div>
          ) : calendarData.pendingActions.length === 0 ? (
            <div className="flex h-full min-h-[300px] flex-col items-center justify-center p-6 text-center">
              <div className="bg-muted/50 mb-3 rounded-full p-3">
                <ZapOffIcon className="text-muted-foreground h-6 w-6" />
              </div>
              <p className="text-muted-foreground mb-1 text-sm font-medium">No pending actions</p>
              <p className="text-muted-foreground text-xs">
                Your agent hasn't generated any actions that need scheduling yet.
              </p>
            </div>
          ) : (
            <div className="flex flex-col">
              {calendarData.pendingActions
                .filter((action) => {
                  // CRITICAL: Final defensive filter - only show agent-generated pending actions
                  // Exclude:
                  // 1. Any action that is NOT pending status (scheduled, approved, etc.)
                  // 2. Any pending action with postAt set (auto-scheduled)
                  // This is the final safety net to ensure "Actions to Schedule" only shows
                  // actions that truly need manual scheduling
                  if (action.status !== "pending") return false
                  if (action.postAt) return false
                  return true
                })
                .map((action) => (
                  <ActionItem
                    key={action.id}
                    action={action}
                    agentId={agentData.id}
                    onStatusUpdate={updateActionStatus}
                  />
                ))}

              {/* Load more button */}
              {calendarData.hasMorePending && (
                <div className="border-t p-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={loadMorePendingActions}
                    disabled={calendarData.isCalendarLoading}
                    className="w-full"
                  >
                    {calendarData.isCalendarLoading ? (
                      <>
                        <RefreshCwIcon className="mr-2 h-4 w-4 animate-spin" />
                        Loading more...
                      </>
                    ) : (
                      "Load more pending actions"
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// Updated ActionItem component with callback
function ActionItem({
  action,
  agentId,
  onStatusUpdate,
}: {
  action: InferSelectModel<typeof actionsTable>
  agentId: string
  onStatusUpdate: (actionId: string, status: "scheduled" | "rejected", postAt?: Date) => void
}) {
  const { agentData } = useAgentAnalytics()
  const [isScheduleOpen, setIsScheduleOpen] = useState(false)
  const [isRejectOpen, setIsRejectOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [postDate, setPostDate] = useState(() => {
    const now = new Date()
    now.setHours(now.getHours() + 2)
    return now
  })

  const getActionTypeLabel = (type: string) => {
    switch (type) {
      case "post":
        return "POST"
      case "reply":
        return "REPLY"
      case "retweet":
      case "repost":
        return "REPOST"
      case "like":
        return "LIKE"
      case "quote":
        return "QUOTE"
      case "comment":
        return "COMMENT"
      case "upvote":
        return "UPVOTE"
      case "downvote":
        return "DOWNVOTE"
      default:
        return type.toUpperCase()
    }
  }

  const getActionContent = (action: InferSelectModel<typeof actionsTable>): string => {
    if (!action.data) return "No content"

    const data = action.data as any

    // Handle posts (Twitter, LinkedIn, Reddit)
    if (action.type === "post") {
      if (data.content) {
        if (typeof data.content === "string") {
          return data.content
        } else if (typeof data.content === "object" && data.content.text) {
          return data.content.text
        }
      }
      // Reddit post
      if (data.title) {
        return `${data.title}${data.content ? `: ${data.content}` : ''}`
      }
    } 
    // Handle replies (Twitter/LinkedIn) and comments (Reddit)
    else if ((action.type === "reply" || action.type === "quote" || (action.type as string) === "comment")) {
      if (typeof data.content === "string") {
        return data.content
      }
      // Reddit comment might use 'text' field
      if (data.text && typeof data.text === "string") {
        return data.text
      }
      // Check for parent post context
      if (data.parentPost) {
        const parentTitle = data.parentPost.title || data.parentPost.text || "a post"
        return `Commenting on: ${parentTitle}`
      }
    } 
    // Handle likes (Twitter/LinkedIn)
    else if (action.type === "like" && data.likedTweet) {
      const tweet = data.likedTweet
      return tweet.text || tweet.permanentUrl || "Liked a tweet"
    } 
    // Handle reposts
    else if (action.type === "repost" && data.repostedTweet) {
      const tweet = data.repostedTweet
      return tweet.text || tweet.permanentUrl || "Reposted a tweet"
    }
    // Handle Reddit upvotes/downvotes
    else if ((action.type as string) === "upvote" || (action.type as string) === "downvote") {
      if (data.targetPost) {
        const post = data.targetPost
        const title = post.title || post.text || "a post"
        return `${action.type === "upvote" ? "Upvoting" : "Downvoting"}: ${title}`
      }
      if (data.targetComment) {
        const comment = data.targetComment
        return `${action.type === "upvote" ? "Upvoting" : "Downvoting"} comment: ${comment.text || "a comment"}`
      }
      return `${action.type === "upvote" ? "Upvote" : "Downvote"} on r/${data.subreddit || "unknown"}`
    }

    return "No content"
  }

  const formatTime = (date: Date) => {
    return date.toTimeString().slice(0, 5)
  }

  const handleDateSelect = (selectedDate: Date) => {
    setPostDate((prev) => {
      const d = new Date(prev)
      d.setFullYear(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate())
      return d
    })
  }

  const handleSchedule = async () => {
    trackContentInteraction(
      "approved",
      action.type as any, // Track all action types
      agentId,
    )

    setIsLoading(true)
    setIsScheduleOpen(false)

    try {
      await scheduleCalendarEntry(action.id, postDate)
      // Update parent component
      onStatusUpdate(action.id, "scheduled", postDate)

      toast({
        title: "Action scheduled",
        description: `Scheduled for ${format(postDate, "PPP 'at' h:mm a")}`,
      })
    } catch (error) {
      toast({
        title: "Failed to schedule action",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleReject = async () => {
    trackContentInteraction(
      "rejected",
      action.type as any, // Track all action types
      agentId,
    )

    setIsLoading(true)
    setIsRejectOpen(false)

    try {
      await rejectCalendarEntry(action.id, "Rejected from calendar")
      // Update parent component
      onStatusUpdate(action.id, "rejected")

      toast({
        title: "Action rejected",
        description: "The action has been rejected",
      })
    } catch (error) {
      toast({
        title: "Failed to reject action",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const content = getActionContent(action)
  const truncatedContent = content.length > 100 ? content.substring(0, 100) + "..." : content

  return (
    <div className="border-border/30 border-b last:border-b-0">
      <div className="flex items-start gap-3 p-4">
        <div className="flex-shrink-0">
          <div className="bg-primary/10 text-primary rounded px-2 py-1 text-xs font-semibold">
            {getActionTypeLabel(action.type)}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-foreground mb-2 line-clamp-3 text-sm">{truncatedContent}</p>
          <p className="text-muted-foreground text-xs">
            Created {format(action.createdAt, "MMM d, h:mm a")}
          </p>
        </div>

        <div className="flex flex-shrink-0 gap-2">
          <Dialog open={isScheduleOpen} onOpenChange={setIsScheduleOpen}>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DialogTrigger asChild>
                    <span>
                      <Button size="sm" disabled={isLoading || agentData.status !== "running"}>
                        Schedule
                      </Button>
                    </span>
                  </DialogTrigger>
                </TooltipTrigger>
                {agentData.status !== "running" && (
                  <TooltipContent>
                    <p>Agent must be running to schedule actions</p>
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>

            {/* <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    <Button size="sm" disabled={isLoading || agentStatus !== "running"}>
                      Schedule
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  <p>
                    {isLoading
                      ? "Loading..."
                      : agentStatus !== "running"
                        ? "Agent must be running to schedule actions"
                        : "Schedule this action"}
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider> */}

            <DialogContent>
              <DialogHeader>
                <DialogTitle>Schedule Action</DialogTitle>
              </DialogHeader>

              <div className="grid grid-cols-2 items-stretch gap-2 rounded-md border p-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="bg-background-secondary h-full justify-start text-left font-normal"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {format(postDate, "PPP")}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={postDate}
                      onSelect={(date) => date && handleDateSelect(date)}
                      disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                    />
                  </PopoverContent>
                </Popover>
                <Input
                  type="time"
                  value={formatTime(postDate)}
                  onChange={(e) => {
                    const [h, m] = e.target.value.split(":").map((x) => parseInt(x, 10))
                    setPostDate((prev) => {
                      const d = new Date(prev)
                      d.setHours(h, m)
                      return d
                    })
                  }}
                  className="bg-background-secondary"
                />
              </div>

              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="ghost">Cancel</Button>
                </DialogClose>
                <Button onClick={handleSchedule} loading={isLoading}>
                  Schedule
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Popover open={isRejectOpen} onOpenChange={setIsRejectOpen}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="sm" disabled={isLoading}>
                <XIcon className="h-4 w-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80">
              <div className="space-y-3">
                <div>
                  <h4 className="font-medium text-sm">Reject Action</h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    Are you sure you want to reject this action? This action cannot be undone.
                  </p>
                </div>
                <div className="flex gap-2 justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsRejectOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleReject}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>

        </div>
      </div>
    </div>
  )
}
