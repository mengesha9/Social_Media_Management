"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import {
  approveCalendarEntry,
  deleteCalendarEntry,
  generateCalendarEntry,
  getActionInfo,
  rejectCalendarEntry,
  updateCalendarEntry,
} from "@/fetches/calendar"
import { trpc } from "@/lib/trpc/react"
import { updateActionContent } from "@/mutations/agent/updateActionContent"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import {
  closestCenter,
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core"
import {
  actionsTable,
  InferSelectModel,
  TwitterPostData,
  TwitterQuoteData,
  TwitterReplyData,
} from "@squib/db"
import {
  addDays,
  addHours,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  FilterIcon,
  GripVertical,
  HeartIcon,
  MessageSquareIcon,
  PencilIcon,
  PlusIcon,
  RefreshCw,
  RepeatIcon,
  X,
  XIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import CalendarEventDialog from "./calendar-event-dialog"
import CalendarExportButton from "./calendar-export-button"

type ViewMode = "week" | "month"

interface CalendarEvent {
  id: string
  title: string
  startTime: Date
  endTime: Date
  type: "post" | "reply" | "quote" | "repost" | "like" | "comment" | "upvote" | "downvote"
  agentId?: string
  content?: string
  platform?: "twitter" | "linkedin" | "reddit" | "instagram"
  isPlaceholder?: boolean
}

function transformActionToCalendarEvent(
  action: InferSelectModel<typeof actionsTable>,
): CalendarEvent | null {
  // Only show actions with postAt timestamp in calendar - these have been assigned to time slots
  // Accept "pending" (auto-scheduled, awaiting approval), "scheduled" (approved), and "approved" statuses
  if (
    !action.postAt ||
    (action.status !== "scheduled" && action.status !== "pending" && action.status !== "approved")
  )
    return null

  const data = action.data as TwitterPostData | TwitterReplyData | TwitterQuoteData | any

  // Check if this is a placeholder action
  const isPlaceholder = data && typeof data === "object" && Boolean(data.placeholder)

  // Check if this is an engagement action (reply, comment, repost, like, etc.)
  const isEngagementAction = [
    "reply",
    "comment",
    "repost",
    "like",
    "upvote",
    "downvote",
    "quote",
  ].includes(action.type)

  let title = ""
  let content = ""

  // If placeholder, set appropriate title based on action type
  if (isPlaceholder) {
    // For engagement actions, show the action type as title
    // For post placeholders, show "Post" as title
    if (isEngagementAction) {
      const actionTypeLabels: Record<string, string> = {
        reply: "Reply",
        comment: "Comment",
        repost: "Repost",
        like: "Like",
        upvote: "Upvote",
        downvote: "Downvote",
        quote: "Quote",
      }
      title = actionTypeLabels[action.type] || "Engagement"
    } else {
      title = "Post"
    }
    content = ""
  } else {
    switch (action.type as string) {
      case "post":
        const postData = data as any
        // Handle Reddit posts with title
        if (postData.title) {
          content = postData.title + (postData.content ? `: ${postData.content}` : "")
          title =
            postData.title.length > 30 ? postData.title.substring(0, 30) + "..." : postData.title
        } else {
          content =
            typeof postData.content === "string" ? postData.content : postData.content?.text || ""
          title = content.length > 30 ? content.substring(0, 30) + "..." : content
        }
        break
      case "reply":
        const replyData = data as TwitterReplyData
        content = replyData.content || ""
        title = "Reply: " + (content.length > 25 ? content.substring(0, 25) + "..." : content)
        break
      case "quote":
        const quoteData = data as TwitterQuoteData
        content = quoteData.content || ""
        title = "Quote: " + (content.length > 25 ? content.substring(0, 25) + "..." : content)
        break
      case "comment":
        const commentData = data as any
        content = commentData.text || commentData.content || ""
        title = "Comment: " + (content.length > 25 ? content.substring(0, 25) + "..." : content)
        break
      case "upvote":
        const upvoteData = data as any
        if (upvoteData.targetPost?.title) {
          title = "Upvote: " + upvoteData.targetPost.title.substring(0, 25)
        } else {
          title = "Upvote"
        }
        break
      case "downvote":
        const downvoteData = data as any
        if (downvoteData.targetPost?.title) {
          title = "Downvote: " + downvoteData.targetPost.title.substring(0, 25)
        } else {
          title = "Downvote"
        }
        break
      case "repost":
        title = "Repost"
        break
      case "like":
        title = "Like"
        break
      default:
        title = "Scheduled Action"
    }
  }

  return {
    id: action.id,
    title,
    content,
    startTime: action.postAt,
    endTime: new Date(action.postAt.getTime() + 15 * 60 * 1000), // 15 minutes
    type: action.type as CalendarEvent["type"],
    agentId: action.agentId,
    platform: action.client as CalendarEvent["platform"],
    isPlaceholder,
  }
}

export default function CalendarMainView() {
  const { calendarData, fetchScheduledActions, updateActionStatus, agentData, setCalendarData } =
    useAgentAnalytics()
  const router = useRouter()
  const [viewMode, setViewMode] = useState<ViewMode>("week")
  const [currentDate, setCurrentDate] = useState(startOfDay(new Date()))
  const [currentTime, setCurrentTime] = useState(new Date())
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const refetchTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const [activeEvent, setActiveEvent] = useState<CalendarEvent | null>(null)
  // Track optimistic updates: object of actionId -> new postAt date (using object instead of Map for better React reactivity)
  const [optimisticUpdates, setOptimisticUpdates] = useState<Record<string, Date>>({})
  // Slot details popup state
  const [slotPopup, setSlotPopup] = useState<{
    slotDate: Date
    events: CalendarEvent[]
    position: { x: number; y: number }
  } | null>(null)
  // Track if a drag is currently in progress
  const isDraggingRef = useRef(false)

  const cancelScheduledMutation = trpc.actions.cancelScheduled.useMutation()

  // Filter state (use "all" instead of empty string for Select compatibility)
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")

  // Initialize calendar data on mount (only once)
  const hasInitializedRef = useRef(false)
  useEffect(() => {
    if (!hasInitializedRef.current) {
      hasInitializedRef.current = true
      fetchScheduledActions()
    }
  }, [fetchScheduledActions])

  // Refetch when filters change (debounced to avoid rapid API calls)
  useEffect(() => {
    // Skip if this is the initial mount (handled by the effect above)
    if (!hasInitializedRef.current) return

    const filters: { types?: string[]; statuses?: string[] } = {}

    if (typeFilter && typeFilter !== "all") {
      filters.types = [typeFilter]
    }

    if (statusFilter && statusFilter !== "all") {
      filters.statuses = [statusFilter]
    }

    // Debounce filter changes to avoid rapid API calls
    const timeoutId = setTimeout(() => {
      fetchScheduledActions(false, Object.keys(filters).length > 0 ? filters : undefined)
    }, 300) // 300ms debounce

    return () => clearTimeout(timeoutId)
  }, [typeFilter, statusFilter, fetchScheduledActions])

  // Check if any filters are active
  const hasActiveFilters = typeFilter !== "all" || statusFilter !== "all"

  // Clear all filters
  const clearFilters = () => {
    setTypeFilter("all")
    setStatusFilter("all")
  }

  // Clear optimistic updates when calendar data is refetched (but not immediately)
  // We keep them during the refetch to maintain smooth UI
  useEffect(() => {
    // Clear optimistic updates after a short delay to ensure the new data has been processed
    if (!calendarData.isCalendarLoading) {
      const timer = setTimeout(() => {
        setOptimisticUpdates((prev) => {
          // Only clear if there are updates to clear
          if (Object.keys(prev).length > 0) {
            return {}
          }
          return prev
        })
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [calendarData.scheduledActions.length, calendarData.isCalendarLoading])

  // Transform scheduled actions into calendar events, applying optimistic updates
  const events = calendarData.scheduledActions
    .map((action) => {
      // Apply optimistic update if exists
      const optimisticPostAt = optimisticUpdates[action.id]
      if (optimisticPostAt) {
        return { ...action, postAt: optimisticPostAt }
      }
      return action
    })
    .map(transformActionToCalendarEvent)
    .filter((event): event is CalendarEvent => event !== null)

  // Update current time every minute
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date())
    }, 60000)

    return () => clearInterval(interval)
  }, [])

  // Scroll to current time on mount and when data loads (for week view)
  useEffect(() => {
    const scrollToCurrentTime = () => {
      if (viewMode === "week" && scrollContainerRef.current && !calendarData.isCalendarLoading) {
        // Small delay to ensure the DOM is fully rendered
        setTimeout(() => {
          if (scrollContainerRef.current) {
            const now = new Date()
            const currentHour = now.getHours()
            const currentMinutes = now.getMinutes()
            const hourHeight = 60

            const currentTimePosition = (currentHour + currentMinutes / 60) * hourHeight
            const containerHeight = scrollContainerRef.current.clientHeight
            const scrollPosition = Math.max(0, currentTimePosition - containerHeight / 2)

            scrollContainerRef.current.scrollTop = scrollPosition
          }
        }, 100)
      }
    }

    scrollToCurrentTime()
  }, [viewMode, calendarData.isCalendarLoading])

  const handleEventUpdate = () => {
    router.refresh()
  }

  // Listen for newly scheduled actions from recent actions component
  useEffect(() => {
    const handleActionScheduled = (event: CustomEvent) => {
      const { actionId, newStatus, postAt } = event.detail

      if (newStatus === "scheduled" && postAt) {
        // Optimistically add the new scheduled action instead of refetching all data
        // Use debounced silent refetch to avoid showing loading state and prevent rapid calls
        if (refetchTimeoutRef.current) {
          clearTimeout(refetchTimeoutRef.current)
        }
        refetchTimeoutRef.current = setTimeout(() => {
          fetchScheduledActions()
        }, 500) // 500ms debounce
      }
    }

    const handleActionCancelled = (event: CustomEvent) => {
      const { actionId, newStatus } = event.detail

      if (newStatus === "pending") {
        // Update through the provider
        updateActionStatus(actionId, "pending")
      }
    }

    window.addEventListener("calendar-action-scheduled", handleActionScheduled as EventListener)
    window.addEventListener("calendar-action-cancelled", handleActionCancelled as EventListener)

    return () => {
      window.removeEventListener(
        "calendar-action-scheduled",
        handleActionScheduled as EventListener,
      )
      window.removeEventListener(
        "calendar-action-cancelled",
        handleActionCancelled as EventListener,
      )

      // Cleanup timeout
      if (refetchTimeoutRef.current) {
        clearTimeout(refetchTimeoutRef.current)
      }
    }
  }, [fetchScheduledActions, updateActionStatus])

  const handleCancelEvent = async (event: CalendarEvent) => {
    try {
      // Find the original action to check its status (check both scheduled and pending)
      const action =
        calendarData.scheduledActions.find((a) => a.id === event.id) ||
        calendarData.pendingActions.find((a) => a.id === event.id)

      // Permanently delete the action from the database
      await deleteCalendarEntry(event.id)

      // For scheduled actions, also cancel in-memory timers via Go backend
      // This is best effort - if it fails, we still delete from DB
      if (action?.status === "scheduled") {
        try {
          await cancelScheduledMutation
            .mutateAsync({
              id: event.id,
            })
            .catch(() => {
              // Ignore errors from Go backend - we're deleting from DB anyway
            })
        } catch (error) {
          toast({
            title: "Failed to cancel action",
            description: error instanceof Error ? error.message : "Please try again",
            variant: "destructive",
          })
        }
      }

      // Update local state to remove the action from both scheduledActions and pendingActions
      // This provides immediate UI feedback before the refresh
      setCalendarData((prev) => {
        const wasInPending = prev.pendingActions.some((a) => a.id === event.id)
        return {
          ...prev,
          scheduledActions: prev.scheduledActions.filter((a) => a.id !== event.id),
          pendingActions: prev.pendingActions.filter((a) => a.id !== event.id),
          // Update pending count if it was in pending actions
          totalPendingCount: wasInPending
            ? Math.max(0, prev.totalPendingCount - 1)
            : prev.totalPendingCount,
        }
      })

      // Refresh calendar to ensure consistency with server
      await fetchScheduledActions(true) // silent refresh

      // Dispatch event to notify other components
      window.dispatchEvent(
        new CustomEvent("calendar-action-deleted", {
          detail: { actionId: event.id },
        }),
      )

      toast({
        title: "Action deleted",
        description: "The scheduled action has been permanently deleted",
      })
    } catch (error) {
      toast({
        title: "Failed to delete action",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    }
  }

  const navigatePrevious = () => {
    if (viewMode === "week") {
      // In week view, we navigate by days, not weeks, since we start from today
      setCurrentDate((prev) => subWeeks(prev, 1))
    } else {
      setCurrentDate((prev) => subMonths(prev, 1))
    }
  }

  const navigateNext = () => {
    if (viewMode === "week") {
      // In week view, we navigate by days, not weeks, since we start from today
      setCurrentDate((prev) => addWeeks(prev, 1))
    } else {
      setCurrentDate((prev) => addMonths(prev, 1))
    }
  }

  const goToToday = () => {
    setCurrentDate(new Date())
  }

  const handleEmptySlotClick = (date: Date) => {
    setSelectedDate(date)
    setIsEventDialogOpen(true)
  }

  const handleSlotClick = (
    slotDate: Date,
    slotEvents: CalendarEvent[],
    event: React.MouseEvent,
  ) => {
    // Get the position of the clicked element
    const element = event.currentTarget as HTMLElement | null

    // Guard against null currentTarget (can happen with setTimeout delays)
    if (!element) {
      return
    }

    const rect = element.getBoundingClientRect()

    // Set the popup position relative to the slot
    setSlotPopup({
      slotDate,
      events: slotEvents,
      position: {
        x: rect.left + rect.width / 2,
        y: rect.top,
      },
    })
  }

  const closeSlotPopup = () => {
    setSlotPopup(null)
  }

  const handleDragStart = (event: DragStartEvent) => {
    isDraggingRef.current = true
    const eventId = event.active.id as string
    const draggedEvent = events.find((e) => e.id === eventId)
    if (draggedEvent) {
      setActiveEvent(draggedEvent)
    }
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    setActiveEvent(null)
    // Reset drag state after a short delay
    setTimeout(() => {
      isDraggingRef.current = false
    }, 100)

    if (!over || !active) return

    const eventId = active.id as string
    const dropSlotId = over.id as string

    // Find the event being moved
    const movedEvent = events.find((e) => e.id === eventId)
    if (!movedEvent) return

    let newDate: Date | null = null

    // Check if it's a week view drop: format is "slot-{dayIndex}-{hour}"
    const weekSlotMatch = dropSlotId.toString().match(/^slot-(\d+)-(\d+)$/)
    if (weekSlotMatch) {
      const dayIndex = parseInt(weekSlotMatch[1], 10)
      const hour = parseInt(weekSlotMatch[2], 10)

      // Calculate the new date based on the week view
      const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentDate, i))
      const targetDay = weekDays[dayIndex]
      if (!targetDay) return

      newDate = addHours(startOfDay(targetDay), hour)
    }
    // Check if it's a month view drop: format is "month-day-{ISOString}"
    else if (dropSlotId.toString().startsWith("month-day-")) {
      const dayISOString = dropSlotId.toString().replace("month-day-", "")
      const targetDay = new Date(dayISOString)

      if (isNaN(targetDay.getTime())) return

      // Keep the same time as the original event, just change the date
      const originalTime = movedEvent.startTime
      newDate = new Date(targetDay)
      newDate.setHours(
        originalTime.getHours(),
        originalTime.getMinutes(),
        originalTime.getSeconds(),
        originalTime.getMilliseconds(),
      )
    } else {
      // Unknown drop target
      return
    }

    if (!newDate) return

    // Don't update if dropped in the same slot (for week view) or same day (for month view)
    if (weekSlotMatch) {
      // Week view: check same day and hour
      if (
        isSameDay(newDate, movedEvent.startTime) &&
        newDate.getHours() === movedEvent.startTime.getHours()
      ) {
        return
      }
    } else {
      // Month view: check same day
      if (isSameDay(newDate, movedEvent.startTime)) {
        return
      }
    }

    // Optimistically update the UI immediately
    setOptimisticUpdates((prev) => ({
      ...prev,
      [eventId]: newDate,
    }))

    try {
      // Update via API
      await updateCalendarEntry(eventId, {
        postAt: newDate,
      })

      // Silently refetch to get updated data from server (no loading state)
      await fetchScheduledActions(true)

      // Don't clear optimistic update here - let the useEffect handle it
      // This ensures the UI stays smooth during the transition

      toast({
        title: "Event rescheduled",
        description: `Moved to ${format(newDate, "PPP 'at' h:mm a")}`,
      })
    } catch (error) {
      // Revert optimistic update on error
      setOptimisticUpdates((prev) => {
        const { [eventId]: _, ...rest } = prev
        return rest
      })

      // Silently refetch to restore original state
      await fetchScheduledActions(true)

      toast({
        title: "Failed to reschedule",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    }
  }

  if (calendarData.isCalendarLoading) {
    return (
      <div className="bg-card flex h-full flex-col rounded-lg border">
        <div className="border-b px-4 py-3">
          <h3 className="text-base font-semibold">Calendar</h3>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="text-muted-foreground">Loading scheduled actions...</div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-card flex h-full flex-col rounded-lg border">
      <div className="space-y-3 border-b px-4 py-3">
        {/* Header Row 1: Title and Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-start">
            <h3 className="text-base font-semibold">
              {viewMode === "week"
                ? `${format(currentDate, "MMM d")} - ${format(addDays(currentDate, 6), "MMM d, yyyy")}`
                : format(currentDate, "MMMM yyyy")}
            </h3>

            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={goToToday}
                disabled={isSameDay(currentDate, new Date())}
              >
                Today
              </Button>
              <Button variant="ghost" size="icon" onClick={navigatePrevious} className="h-8 w-8">
                <ChevronLeftIcon className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={navigateNext} className="h-8 w-8">
                <ChevronRightIcon className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <CalendarExportButton
              agentId={agentData?.id}
              platform={agentData?.client}
              currentDate={currentDate}
              viewMode={viewMode}
            />
            <div className="flex rounded-md shadow-sm">
              <Button
                size="sm"
                variant={viewMode === "week" ? "primary" : "outline"}
                onClick={() => setViewMode("week")}
                className="rounded-r-none"
              >
                Week
              </Button>
              <Button
                size="sm"
                variant={viewMode === "month" ? "primary" : "outline"}
                onClick={() => setViewMode("month")}
                className="rounded-l-none border-l-0"
              >
                Month
              </Button>
            </div>
          </div>
        </div>

        {/* Header Row 2: Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <FilterIcon className="text-muted-foreground h-4 w-4 shrink-0" />
            <span className="text-muted-foreground shrink-0 text-xs font-medium">Filters:</span>

            {/* Type Filter */}
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-8 w-[120px] text-xs">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="post">Post</SelectItem>
                <SelectItem value="reply">Reply</SelectItem>
                <SelectItem value="comment">Comment</SelectItem>
                <SelectItem value="quote">Quote</SelectItem>
                <SelectItem value="repost">Repost</SelectItem>
                <SelectItem value="like">Like</SelectItem>
                <SelectItem value="upvote">Upvote</SelectItem>
                <SelectItem value="downvote">Downvote</SelectItem>
              </SelectContent>
            </Select>

            {/* Status Filter */}
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-8 w-[120px] text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="flagged">Flagged</SelectItem>
              </SelectContent>
            </Select>

            {/* Clear Filters Button */}
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 text-xs">
                <X className="mr-1 h-3 w-3" />
                Clear
              </Button>
            )}
          </div>

          {/* Active Filters Badges */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-1">
              {typeFilter && typeFilter !== "all" && (
                <Badge variant="secondary" className="text-xs">
                  Type: {typeFilter}
                  <button
                    onClick={() => setTypeFilter("all")}
                    className="hover:bg-muted ml-1 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              {statusFilter && statusFilter !== "all" && (
                <Badge variant="secondary" className="text-xs">
                  Status: {statusFilter}
                  <button
                    onClick={() => setStatusFilter("all")}
                    className="hover:bg-muted ml-1 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
            </div>
          )}
        </div>
      </div>

      <DndContext
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex flex-1 flex-col overflow-hidden">
          {viewMode === "week" ? (
            <WeekView
              currentDate={currentDate}
              events={events}
              currentTime={currentTime}
              onEventCancel={handleCancelEvent}
              onEmptySlotClick={handleEmptySlotClick}
              scrollContainerRef={scrollContainerRef}
              onSlotClick={handleSlotClick}
              isDraggingRef={isDraggingRef}
            />
          ) : (
            <MonthView
              currentDate={currentDate}
              events={events}
              onEventCancel={handleCancelEvent}
              onEmptySlotClick={handleEmptySlotClick}
              isDraggingRef={isDraggingRef}
            />
          )}
        </div>
        <DragOverlay>
          {activeEvent ? (
            <div
              className={cn(
                "rounded border p-2 text-xs font-medium shadow-lg",
                activeEvent.type === "post"
                  ? "bg-blue-500/90 text-white" // 🟦 Original Posts
                  : ["reply", "quote", "comment"].includes(activeEvent.type)
                    ? "bg-green-500/90 text-white" // 🟩 Replies/Comments
                    : ["repost", "like", "upvote", "downvote"].includes(activeEvent.type)
                      ? "bg-orange-500/90 text-white" // 🟧 Engagements/Reposts
                      : "bg-gray-500/90 text-white",
              )}
            >
              {format(activeEvent.startTime, "h:mm a")} - {activeEvent.title}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <CalendarEventDialog
        isOpen={isEventDialogOpen}
        onOpenChange={setIsEventDialogOpen}
        selectedDate={selectedDate}
        agentId={agentData.id}
      />

      {/* Slot Details Popup */}
      {slotPopup && (
        <SlotDetailsPopup
          slotDate={slotPopup.slotDate}
          events={slotPopup.events}
          position={slotPopup.position}
          onClose={closeSlotPopup}
          onCreateEvent={() => {
            setSelectedDate(slotPopup.slotDate)
            setIsEventDialogOpen(true)
            closeSlotPopup()
          }}
          onEventClick={(event: CalendarEvent) => {
            // Close popup when clicking an event (event will show its own popover)
            closeSlotPopup()
          }}
        />
      )}
    </div>
  )
}

interface ViewProps {
  currentDate: Date
  events: CalendarEvent[]
  onEventCancel: (event: CalendarEvent) => void
  onEmptySlotClick: (date: Date) => void
  isDraggingRef: React.MutableRefObject<boolean>
}

interface WeekViewProps extends ViewProps {
  currentTime: Date
  scrollContainerRef: React.RefObject<HTMLDivElement | null>
  onSlotClick: (slotDate: Date, slotEvents: CalendarEvent[], event: React.MouseEvent) => void
}

interface EventLayout {
  column: number
  columns: number
}

// Calculate non-overlapping layout for events in the same time slot
function calculateEventLayout(events: CalendarEvent[]): EventLayout[] {
  if (events.length === 0) return []
  if (events.length === 1) return [{ column: 0, columns: 1 }]

  // For simplicity, arrange events side by side
  const columns = Math.min(events.length, 3) // Max 3 columns to keep them readable
  return events.map((_, idx) => ({
    column: idx < columns ? idx : idx % columns, // Wrap around for events beyond 3
    columns: columns,
  }))
}

function WeekView({
  currentDate,
  events,
  currentTime,
  onEventCancel,
  onEmptySlotClick,
  scrollContainerRef,
  onSlotClick,
  isDraggingRef,
}: WeekViewProps) {
  // Use currentDate as the starting point for the week
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentDate, i))
  const allHours = Array.from({ length: 24 }, (_, i) => i)

  const formatHour = (hour: number) => {
    if (hour === 0) return "12am"
    if (hour === 12) return "12pm"
    return hour > 12 ? `${hour - 12}pm` : `${hour}am`
  }

  return (
    <div className="flex h-full flex-col">
      {/* Day headers */}
      <div className="grid flex-shrink-0 grid-cols-8 gap-0 border-b lg:grid">
        <div className="w-16"></div>
        {weekDays.map((day) => {
          const isToday = isSameDay(day, new Date())

          return (
            <div key={day.toISOString()} className="border-l px-2 py-3 text-center">
              <div className="text-muted-foreground text-xs">{format(day, "EEE")}</div>
              <div
                className={cn("text-sm font-medium", isToday ? "text-primary" : "text-foreground")}
              >
                {format(day, "d")}
              </div>
            </div>
          )
        })}
      </div>

      {/* Mobile day selector */}
      <div className="flex-shrink-0 border-b p-2 lg:hidden">
        <div className="flex gap-2 overflow-x-auto pb-2">
          {weekDays.map((day) => {
            const isToday = isSameDay(day, new Date())
            return (
              <button
                key={day.toISOString()}
                className={cn(
                  "flex min-w-[60px] flex-col items-center justify-center rounded-md px-3 py-2",
                  isToday ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                )}
                onClick={() => onEmptySlotClick(day)}
              >
                <div className="text-xs">{format(day, "EEE")}</div>
                <div className="text-sm font-medium">{format(day, "d")}</div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Time slots */}
      <div
        ref={scrollContainerRef}
        className="min-h-0 flex-1 overflow-y-auto lg:h-full lg:overflow-y-auto"
      >
        <div className="relative">
          {/* Current time indicator */}
          {weekDays.some((day) => isSameDay(day, currentTime)) && (
            <div
              className="pointer-events-none absolute z-20 grid w-full grid-cols-8 gap-0"
              style={{
                top: `${(currentTime.getHours() + currentTime.getMinutes() / 60) * 60}px`,
                height: "2px",
              }}
            >
              <div className="w-16"></div>
              {weekDays.map((day, dayIndex) => (
                <div key={`time-indicator-${dayIndex}`} className="relative">
                  {isSameDay(day, currentTime) && (
                    <>
                      <div className="bg-primary absolute inset-0" />
                      <div className="bg-primary absolute top-1/2 -left-1 h-2 w-2 -translate-y-1/2 rounded-full" />
                    </>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Hour rows */}
          {allHours.map((hour) => (
            <div
              key={hour}
              className="grid h-auto grid-cols-1 gap-0 border-t lg:h-[60px] lg:grid-cols-8"
            >
              <div className="text-muted-foreground w-16 pt-2 pr-3 text-right text-xs">
                {formatHour(hour)}
              </div>

              {weekDays.map((day, dayIndex) => {
                const slotDate = addHours(startOfDay(day), hour)
                const slotEvents = events.filter(
                  (event) => isSameDay(event.startTime, day) && event.startTime.getHours() === hour,
                )

                // Calculate event layout to prevent overlaps
                const eventLayout = slotEvents.length > 0 ? calculateEventLayout(slotEvents) : []

                return (
                  <TimeSlot
                    key={`${hour}-${dayIndex}`}
                    dayIndex={dayIndex}
                    hour={hour}
                    slotDate={slotDate}
                    slotEvents={slotEvents}
                    eventLayout={eventLayout}
                    onEventCancel={onEventCancel}
                    onEmptySlotClick={onEmptySlotClick}
                    onSlotClick={onSlotClick}
                    isDraggingRef={isDraggingRef}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function MonthView({
  currentDate,
  events,
  onEventCancel,
  onEmptySlotClick,
  isDraggingRef,
}: ViewProps) {
  const monthStart = startOfMonth(currentDate)
  const monthEnd = endOfMonth(currentDate)
  const startDate = startOfWeek(monthStart)
  const endDate = addDays(startOfWeek(monthEnd), 6)

  const days = eachDayOfInterval({ start: startDate, end: endDate })
  const weeks = []
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7))
  }

  return (
    <div className="flex h-full flex-col">
      {/* Day headers */}
      <div className="grid grid-cols-7 gap-0 border-b">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div key={day} className="text-muted-foreground py-2 text-center text-sm font-medium">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid flex-1 grid-rows-6 gap-0">
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="grid grid-cols-7 gap-0">
            {week.map((day) => {
              const dayEvents = events.filter((event) => isSameDay(event.startTime, day))
              const isCurrentMonth = isSameMonth(day, currentDate)
              const isToday = isSameDay(day, new Date())

              return (
                <MonthDayCell
                  key={day.toISOString()}
                  day={day}
                  isCurrentMonth={isCurrentMonth}
                  isToday={isToday}
                  dayEvents={dayEvents}
                  onEmptySlotClick={onEmptySlotClick}
                  onEventCancel={onEventCancel}
                  isDraggingRef={isDraggingRef}
                />
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

interface MonthDayCellProps {
  day: Date
  isCurrentMonth: boolean
  isToday: boolean
  dayEvents: CalendarEvent[]
  onEmptySlotClick: (date: Date) => void
  onEventCancel: (event: CalendarEvent) => void
  isDraggingRef: React.MutableRefObject<boolean>
}

function MonthDayCell({
  day,
  isCurrentMonth,
  isToday,
  dayEvents,
  onEmptySlotClick,
  onEventCancel,
  isDraggingRef,
}: MonthDayCellProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `month-day-${day.toISOString()}`,
  })

  const handleClick = (e: React.MouseEvent) => {
    // Don't trigger empty slot click if dragging
    if (isDraggingRef.current) {
      return
    }

    // Only trigger if clicking on the cell background, not on events
    const target = e.target as HTMLElement
    const isCellBackground =
      target === e.currentTarget ||
      (!target.closest("[data-event-item]") &&
        !target.closest("button") &&
        !target.closest('[role="button"]'))

    if (isCellBackground) {
      onEmptySlotClick(day)
    }
  }

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "hover:bg-muted/20 relative min-h-[100px] cursor-pointer border-r border-b p-2 transition-colors",
        !isCurrentMonth && "bg-muted/10",
        isToday && "bg-primary/5",
        isOver && "bg-primary/20",
      )}
      onClick={handleClick}
    >
      <div
        className={cn(
          "mb-1 text-sm font-medium",
          !isCurrentMonth && "text-muted-foreground",
          isToday && "text-primary",
        )}
      >
        {format(day, "d")}
      </div>

      <div className="space-y-1">
        {dayEvents.slice(0, 3).map((event) => (
          <MonthEventItem key={event.id} event={event} onCancel={onEventCancel} />
        ))}
        {dayEvents.length > 3 && (
          <div className="text-muted-foreground text-xs">+{dayEvents.length - 3} more</div>
        )}
      </div>
    </div>
  )
}

interface TimeSlotProps {
  dayIndex: number
  hour: number
  slotDate: Date
  slotEvents: CalendarEvent[]
  eventLayout: EventLayout[]
  onEventCancel: (event: CalendarEvent) => void
  onEmptySlotClick: (date: Date) => void
  onSlotClick: (slotDate: Date, slotEvents: CalendarEvent[], event: React.MouseEvent) => void
  isDraggingRef: React.MutableRefObject<boolean>
}

function TimeSlot({
  dayIndex,
  hour,
  slotDate,
  slotEvents,
  eventLayout,
  onEventCancel,
  onEmptySlotClick,
  onSlotClick,
  isDraggingRef,
}: TimeSlotProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `slot-${dayIndex}-${hour}`,
  })

  const handleClick = (e: React.MouseEvent) => {
    // Don't show popup if a drag is in progress
    if (isDraggingRef.current) {
      return
    }

    // Only show popup if clicking on the slot background, not on events
    const target = e.target as HTMLElement
    const isSlotBackground =
      target === e.currentTarget ||
      (!target.closest("[data-event-item]") &&
        !target.closest("button") &&
        !target.closest('[role="button"]'))

    if (isSlotBackground) {
      // Capture the element reference before setTimeout to avoid null reference issues
      const clickedElement = e.currentTarget as HTMLElement

      if (!clickedElement) {
        return
      }

      // Use a small delay to ensure drag handlers have finished
      setTimeout(() => {
        // Double-check that we're not dragging and element still exists in DOM
        if (!isDraggingRef.current && clickedElement && document.contains(clickedElement)) {
          // Create a synthetic event with the captured element to ensure currentTarget is available
          const syntheticEvent = {
            ...e,
            currentTarget: clickedElement,
            target: e.target,
          } as React.MouseEvent<HTMLElement>
          onSlotClick(slotDate, slotEvents, syntheticEvent)
        }
      }, 50)
    }
  }

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "relative cursor-pointer border-l transition-colors",
        isOver ? "bg-primary/20" : "hover:bg-muted/20",
      )}
      onClick={handleClick}
    >
      {slotEvents.map((event, idx) => {
        const layout = eventLayout[idx]
        return (
          <EventItem
            key={event.id}
            event={event}
            layout={layout}
            totalColumns={
              eventLayout.length > 0 ? Math.max(...eventLayout.map((l) => l.column)) + 1 : 1
            }
            onCancel={onEventCancel}
          />
        )
      })}
    </div>
  )
}

interface EventItemProps {
  event: CalendarEvent
  layout: EventLayout
  totalColumns: number
  onCancel: (event: CalendarEvent) => void
}

function EventItem({ event, layout, totalColumns, onCancel }: EventItemProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editContent, setEditContent] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [isApproving, setIsApproving] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)
  const { calendarData, fetchScheduledActions, setCalendarData } = useAgentAnalytics()
  const pollingRef = useRef<NodeJS.Timeout | null>(null)
  const isPollingRef = useRef(false)
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: event.id,
  })

  // Get the action status to determine the correct button text
  const action = calendarData.scheduledActions.find((a) => a.id === event.id)
  const actionStatus = action?.status || "scheduled"
  const isPending = actionStatus === "pending"
  const isPlaceholder = event.isPlaceholder

  // Determine if edit should be shown - only for posts with content, not placeholders or engagement actions
  const isEngagementAction = [
    "reply",
    "comment",
    "repost",
    "like",
    "upvote",
    "downvote",
    "quote",
  ].includes(event.type)
  const canEdit =
    event.type === "post" && !isPlaceholder && event.content && actionStatus !== "approved"

  // Watch for when placeholder content is generated
  useEffect(() => {
    if (isGenerating && action && isPollingRef.current) {
      const actionData = action.data as any
      const stillPlaceholder =
        actionData && typeof actionData === "object" && Boolean(actionData.placeholder)

      if (!stillPlaceholder) {
        // Content generated!
        setIsGenerating(false)
        isPollingRef.current = false
        if (pollingRef.current) {
          clearTimeout(pollingRef.current)
          pollingRef.current = null
        }
      }
    }
  }, [action, isGenerating])

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearTimeout(pollingRef.current)
      }
      isPollingRef.current = false
    }
  }, [])

  const getTypeLabel = () => {
    switch (event.type) {
      case "post":
        return "Original Post"
      case "reply":
        return "Reply"
      case "comment":
        return "Comment"
      case "quote":
        return "Quote Tweet"
      case "repost":
        return "Repost"
      case "like":
        return "Like"
      case "upvote":
        return "Upvote"
      case "downvote":
        return "Downvote"
      default:
        return event.type
    }
  }

  const getTypeIcon = () => {
    switch (event.type) {
      case "post":
        return <MessageSquareIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" /> // 🟦 Original Posts
      case "reply":
      case "comment":
        return <MessageSquareIcon className="h-4 w-4 text-green-600 dark:text-green-400" /> // 🟩 Replies/Comments
      case "quote":
        return <RepeatIcon className="h-4 w-4 text-green-600 dark:text-green-400" /> // 🟩 Replies/Comments
      case "repost":
      case "like":
        return <HeartIcon className="h-4 w-4 text-orange-600 dark:text-orange-400" /> // 🟧 Engagements/Reposts
      case "upvote":
        return <ArrowUpIcon className="h-4 w-4 text-orange-600 dark:text-orange-400" /> // 🟧 Engagements/Reposts
      case "downvote":
        return <ArrowDownIcon className="h-4 w-4 text-orange-600 dark:text-orange-400" /> // 🟧 Engagements/Reposts
      default:
        return null
    }
  }

  const getEventColorClass = () => {
    switch (event.type) {
      case "post":
        // 🟦 Original Posts - Blue
        return "bg-blue-500/20 text-blue-600 dark:text-blue-400 hover:bg-blue-500/30 border-blue-500/40"
      case "reply":
      case "quote":
      case "comment":
        // 🟩 Replies/Comments - Green
        return "bg-green-500/20 text-green-600 dark:text-green-400 hover:bg-green-500/30 border-green-500/40"
      case "repost":
      case "like":
      case "upvote":
      case "downvote":
        // 🟧 Engagements/Reposts - Orange
        return "bg-orange-500/20 text-orange-600 dark:text-orange-400 hover:bg-orange-500/30 border-orange-500/40"
      default:
        return "bg-gray-500/20 text-gray-600 dark:text-gray-400 hover:bg-gray-500/30 border-gray-500/40"
    }
  }

  // Calculate position and width based on layout
  const width = `${100 / totalColumns}%`
  const left = `${(100 / totalColumns) * layout.column}%`

  const style = {
    top: "2px",
    bottom: "2px",
    left: left,
    width: `calc(${width} - 4px)`,
    marginRight: "2px",
    zIndex: 10 + layout.column,
    opacity: isDragging ? 0.5 : 1,
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
  }

  // Handle popover open - trigger generation for placeholders
  const handleOpenChange = async (open: boolean) => {
    setIsOpen(open)

    // When opening a placeholder, trigger generation only for post types
    // Engagement actions (reply, comment, like, etc.) don't need content generation
    const isEngagementAction = [
      "reply",
      "comment",
      "repost",
      "like",
      "upvote",
      "downvote",
      "quote",
    ].includes(event.type)
    const shouldGenerate =
      open && isPlaceholder && !isGenerating && !isEngagementAction && event.type === "post"

    if (shouldGenerate) {
      setIsGenerating(true)
      try {
        await generateCalendarEntry(event.id)

        // Poll for content updates
        let pollCount = 0
        const maxPolls = 20 // 20 polls * 1.5s = 30 seconds max
        const pollInterval = 1500

        const pollForContent = async () => {
          if (pollCount >= maxPolls) {
            setIsGenerating(false)
            pollingRef.current = null
            return
          }

          pollCount++
          try {
            const updatedAction = await getActionInfo(event.id)
            // Update only this specific action in calendarData
            setCalendarData((prev) => ({
              ...prev,
              scheduledActions: prev.scheduledActions.map((a) =>
                a.id === event.id ? updatedAction : a,
              ),
            }))
          } catch (error) {
            // If fetch fails, continue polling (might be transient network issue)
            console.error("Failed to fetch action info during polling", {
              actionId: event.id,
              error: error instanceof Error ? error.message : String(error),
            })
          }

          // Continue polling - useEffect will detect when content is ready
          if (pollCount < maxPolls && isGenerating) {
            pollingRef.current = setTimeout(pollForContent, pollInterval)
          } else {
            setIsGenerating(false)
            pollingRef.current = null
          }
        }

        // Start polling after a short delay
        pollingRef.current = setTimeout(pollForContent, pollInterval)
      } catch (error) {
        setIsGenerating(false)
        isPollingRef.current = false
        if (pollingRef.current) {
          clearTimeout(pollingRef.current)
          pollingRef.current = null
        }
        toast({
          title: "Failed to generate content",
          description: error instanceof Error ? error.message : "Please try again",
          variant: "destructive",
        })
      }
    } else if (!open && pollingRef.current) {
      // Stop polling when popover closes
      isPollingRef.current = false
      clearTimeout(pollingRef.current)
      pollingRef.current = null
      setIsGenerating(false)
    }
  }

  // Handle edit dialog open
  const handleEditOpen = () => {
    setEditContent(event.content || "")
    setIsEditOpen(true)
    setIsOpen(false) // Close popover when opening edit dialog
  }

  // Handle edit save
  const handleEditSave = async () => {
    if (!action || !editContent.trim()) return

    setIsSaving(true)
    try {
      const { data, error } = await updateActionContent(
        action.id,
        editContent.trim(),
        event.type as "post" | "reply" | "quote",
        0, // selectedIndex
      )

      if (error || !data) {
        toast({
          title: "Failed to update content",
          description: error || "Please try again",
          variant: "destructive",
        })
        return
      }

      // Refresh calendar data to show updated content
      await fetchScheduledActions(true)

      toast({
        title: "Content updated",
        description: "The post content has been updated successfully.",
      })

      setIsEditOpen(false)
    } catch (error) {
      toast({
        title: "Failed to update content",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  // Handle approve
  const handleApprove = async () => {
    if (!action || actionStatus === "approved" || actionStatus === "rejected") return

    setIsApproving(true)
    try {
      await approveCalendarEntry(action.id)

      // Refresh calendar data
      await fetchScheduledActions(true)

      toast({
        title: "Action approved",
        description: "The action has been approved successfully.",
      })

      setIsOpen(false)
    } catch (error) {
      toast({
        title: "Failed to approve action",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsApproving(false)
    }
  }

  // Handle reject
  const handleReject = async () => {
    if (!action || actionStatus === "rejected") return

    setIsRejecting(true)
    try {
      await rejectCalendarEntry(action.id, "Rejected from calendar")

      // Refresh calendar data
      await fetchScheduledActions(true)

      toast({
        title: "Action rejected",
        description: "The action has been rejected.",
      })

      setIsOpen(false)
    } catch (error) {
      toast({
        title: "Failed to reject action",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsRejecting(false)
    }
  }

  return (
    <>
      <Popover open={isOpen} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <div
            ref={setNodeRef}
            data-event-item
            className={cn(
              "absolute cursor-pointer truncate overflow-hidden rounded border p-1 text-xs font-medium whitespace-nowrap shadow-sm transition-all hover:shadow-md",
              getEventColorClass(),
              isDragging && "opacity-50",
            )}
            style={style}
          >
            <div className="flex h-full items-center gap-1">
              <span className="block flex-1 truncate px-1">
                {format(event.startTime, "h:mm a")} - {event.title}
              </span>
              {/* Drag handle – this gets the dnd listeners, invisible but functional */}
              <span
                {...listeners}
                {...attributes}
                onClick={(e) => e.stopPropagation()}
                className="ml-1 h-full w-4 shrink-0 cursor-grab opacity-0 active:cursor-grabbing"
                aria-label="Drag handle"
              >
                <GripVertical className="h-3 w-3" />
              </span>
            </div>
          </div>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-4" align="start" onClick={(e) => e.stopPropagation()}>
          <div className="space-y-3">
            {/* Header with Type Badge */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <div className="mb-1 flex items-center gap-2">
                  {getTypeIcon()}
                  <span
                    className={cn(
                      "rounded px-2 py-0.5 text-xs font-semibold",
                      event.type === "post" && "bg-blue-500/20 text-blue-700 dark:text-blue-400", // 🟦 Original Posts
                      ["reply", "quote", "comment"].includes(event.type) &&
                        "bg-green-500/20 text-green-700 dark:text-green-400", // 🟩 Replies/Comments
                      ["repost", "like", "upvote", "downvote"].includes(event.type) &&
                        "bg-orange-500/20 text-orange-700 dark:text-orange-400", // 🟧 Engagements/Reposts
                      ![
                        "post",
                        "reply",
                        "quote",
                        "comment",
                        "repost",
                        "like",
                        "upvote",
                        "downvote",
                      ].includes(event.type) && "bg-gray-500/20 text-gray-700 dark:text-gray-400",
                    )}
                  >
                    {getTypeLabel()}
                  </span>
                  {event.platform && (
                    <span className="text-muted-foreground text-xs capitalize">
                      • {event.platform}
                    </span>
                  )}
                </div>
                <div className="text-base font-medium">{event.title}</div>
              </div>
            </div>

            {/* Date & Time */}
            <div className="text-muted-foreground flex items-center gap-2 text-xs">
              <ClockIcon className="h-3.5 w-3.5" />
              <span>{format(event.startTime, "EEEE, MMMM d, yyyy 'at' h:mm a")}</span>
            </div>

            {/* Generating state for placeholders - only for posts */}
            {isPlaceholder && isGenerating && event.type === "post" && (
              <div className="bg-muted/50 text-foreground border-border/50 flex items-center gap-2 rounded border p-2 text-sm">
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Loading content...</span>
              </div>
            )}

            {/* Content Preview or Engagement Message */}
            {!isPlaceholder && event.content && (
              <div className="bg-muted/50 text-foreground border-border/50 rounded border p-2 text-sm">
                <div className="line-clamp-3">{event.content}</div>
              </div>
            )}
            {isPlaceholder &&
              ["reply", "comment", "repost", "like", "upvote", "downvote", "quote"].includes(
                event.type,
              ) && (
                <div className="bg-muted/50 text-foreground border-border/50 rounded border p-2 text-sm italic">
                  Target to be discovered at execution time
                </div>
              )}
            {!isPlaceholder &&
              !event.content &&
              ["reply", "comment", "repost", "like", "upvote", "downvote", "quote"].includes(
                event.type,
              ) && (
                <div className="bg-muted/50 text-foreground border-border/50 rounded border p-2 text-sm italic">
                  Engagement action - target to be discovered at execution time
                </div>
              )}

            {/* Divider */}
            <div className="border-t" />

            {/* Actions */}
            <div className="flex flex-col gap-2">
              {/* Approve/Reject buttons - show for all actions (including placeholders and engagement actions) */}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={handleApprove}
                  disabled={
                    isApproving ||
                    isRejecting ||
                    isGenerating ||
                    actionStatus === "approved" ||
                    actionStatus === "rejected"
                  }
                  loading={isApproving}
                >
                  Approve
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  className="flex-1"
                  onClick={handleReject}
                  disabled={
                    isApproving || isRejecting || isGenerating || actionStatus === "rejected"
                  }
                  loading={isRejecting}
                >
                  Reject
                </Button>
              </div>

              {/* Edit and Cancel buttons */}
              <div className="flex gap-2">
                {canEdit && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={handleEditOpen}
                    disabled={isGenerating || isApproving || isRejecting}
                  >
                    <PencilIcon className="mr-1 h-3 w-3" />
                    Edit
                  </Button>
                )}
                <Button
                  variant="destructive"
                  size="sm"
                  className={canEdit ? "flex-1" : "w-full"}
                  onClick={() => {
                    onCancel(event)
                    setIsOpen(false)
                  }}
                  disabled={isGenerating || isApproving || isRejecting}
                >
                  <XIcon className="mr-1 h-3 w-3" />
                  {isPending
                    ? `Cancel ${event.type === "post" ? "Post" : event.type === "reply" ? "Reply" : event.type === "comment" ? "Comment" : "Action"}`
                    : `Cancel Scheduled ${event.type === "post" ? "Post" : event.type === "reply" ? "Reply" : event.type === "comment" ? "Comment" : "Action"}`}
                </Button>
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[600px]" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Edit Post Content</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4" onClick={(e) => e.stopPropagation()}>
            <div className="space-y-2">
              <label className="text-sm font-medium">Content</label>
              <Textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onFocus={(e) => e.stopPropagation()}
                placeholder="Enter post content..."
                className="min-h-[200px]"
                disabled={isSaving}
              />
            </div>
          </div>
          <DialogFooter onClick={(e) => e.stopPropagation()}>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button
              onClick={handleEditSave}
              disabled={isSaving || !editContent.trim()}
              loading={isSaving}
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

interface SlotDetailsPopupProps {
  slotDate: Date
  events: CalendarEvent[]
  position: { x: number; y: number }
  onClose: () => void
  onCreateEvent: () => void
  onEventClick: (event: CalendarEvent) => void
}

function SlotDetailsPopup({
  slotDate,
  events,
  position,
  onClose,
  onCreateEvent,
  onEventClick,
}: SlotDetailsPopupProps) {
  const popupRef = useRef<HTMLDivElement>(null)
  const [adjustedPosition, setAdjustedPosition] = useState(position)

  // Close on outside click and Escape key
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose()
      }
    }

    // Add a small delay to prevent immediate close on the click that opened it
    const timeoutId = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside, true)
      document.addEventListener("keydown", handleEscape)
    }, 100)

    return () => {
      clearTimeout(timeoutId)
      document.removeEventListener("mousedown", handleClickOutside, true)
      document.removeEventListener("keydown", handleEscape)
    }
  }, [onClose])

  // Adjust position to keep popup in viewport
  useEffect(() => {
    if (popupRef.current) {
      const rect = popupRef.current.getBoundingClientRect()
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight

      let x = position.x
      let y = position.y

      // Adjust horizontal position
      if (x + rect.width / 2 > viewportWidth) {
        x = viewportWidth - rect.width / 2 - 10
      }
      if (x - rect.width / 2 < 10) {
        x = rect.width / 2 + 10
      }

      // Adjust vertical position
      if (y + rect.height > viewportHeight) {
        y = position.y - rect.height - 10
      }
      if (y < 10) {
        y = 10
      }

      setAdjustedPosition({ x, y })
    }
  }, [position])

  const getEventColorClass = (type: CalendarEvent["type"]) => {
    switch (type) {
      case "post":
        return "bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-400" // 🟦 Original Posts
      case "reply":
      case "quote":
      case "comment":
        return "bg-green-500/10 border-green-500/30 text-green-700 dark:text-green-400" // 🟩 Replies/Comments
      case "repost":
      case "like":
      case "upvote":
      case "downvote":
        return "bg-orange-500/10 border-orange-500/30 text-orange-700 dark:text-orange-400" // 🟧 Engagements/Reposts
      default:
        return "bg-gray-500/10 border-gray-500/30 text-gray-700 dark:text-gray-400"
    }
  }

  return (
    <div
      ref={popupRef}
      className="bg-card animate-in fade-in-0 zoom-in-95 fixed z-50 w-80 rounded-lg border p-4 shadow-lg"
      style={{
        left: `${adjustedPosition.x}px`,
        top: `${adjustedPosition.y + 5}px`,
        transform: "translateX(-50%)",
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-3 flex items-start justify-between">
        <div className="flex-1">
          <div className="mb-1 flex items-center gap-2">
            <ClockIcon className="text-primary h-4 w-4" />
            <div className="text-base font-semibold">Time Slot Details</div>
          </div>
          <div className="text-muted-foreground text-xs">
            {format(slotDate, "EEEE, MMMM d, yyyy")}
          </div>
        </div>
        <button
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground hover:bg-muted rounded p-1 transition-colors"
          aria-label="Close"
        >
          <XIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Slot Details Section */}
      <div className="mb-3 border-b pb-3">
        <div className="text-muted-foreground mb-1 text-xs font-medium">Slot Details</div>
        <div className="space-y-1 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Time:</span>
            <span className="font-medium">{format(slotDate, "h:mm a")}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Date:</span>
            <span className="font-medium">{format(slotDate, "MMM d, yyyy")}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Day:</span>
            <span className="font-medium">{format(slotDate, "EEEE")}</span>
          </div>
        </div>
      </div>

      {/* Events Section */}
      {events.length > 0 ? (
        <div className="mb-3">
          <div className="text-muted-foreground mb-2 text-xs font-medium">
            {events.length} {events.length === 1 ? "event" : "events"} scheduled
          </div>
          <div className="max-h-48 space-y-2 overflow-y-auto">
            {events.map((event) => (
              <button
                key={event.id}
                onClick={() => onEventClick(event)}
                className={cn(
                  "w-full rounded border p-2 text-left text-xs transition-colors hover:opacity-80",
                  getEventColorClass(event.type),
                )}
              >
                <div className="truncate font-medium">{event.title}</div>
                <div className="mt-0.5 flex items-center gap-2 text-xs opacity-75">
                  <span>{format(event.startTime, "h:mm a")}</span>
                  <span className="opacity-50">•</span>
                  <span className="capitalize">{event.type}</span>
                  {event.isPlaceholder && event.type === "post" && (
                    <>
                      <span className="opacity-50">•</span>
                      <span className="italic opacity-60">Click to generate</span>
                    </>
                  )}
                  {event.isPlaceholder &&
                    ["reply", "comment", "repost", "like", "upvote", "downvote", "quote"].includes(
                      event.type,
                    ) && (
                      <>
                        <span className="opacity-50">•</span>
                        <span className="italic opacity-60">Engagement slot</span>
                      </>
                    )}
                </div>
                {!event.isPlaceholder && event.content && (
                  <div className="mt-1 line-clamp-2 text-xs opacity-60">{event.content}</div>
                )}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-muted/30 text-muted-foreground mb-3 rounded p-3 text-center text-sm">
          No events scheduled for this time slot
        </div>
      )}

      <Button onClick={onCreateEvent} size="sm" className="w-full" variant="outline">
        <PlusIcon className="mr-2 h-4 w-4" />
        Create event
      </Button>
    </div>
  )
}

interface MonthEventItemProps {
  event: CalendarEvent
  onCancel: (event: CalendarEvent) => void
}

function MonthEventItem({ event, onCancel }: MonthEventItemProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editContent, setEditContent] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [isApproving, setIsApproving] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)
  const { calendarData, fetchScheduledActions, setCalendarData } = useAgentAnalytics()
  const pollingRef = useRef<NodeJS.Timeout | null>(null)
  const isPollingRef = useRef(false)
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: event.id,
  })

  // Get the action status to determine the correct button text and behavior
  const action = calendarData.scheduledActions.find((a) => a.id === event.id)
  const actionStatus = action?.status || "scheduled"
  const isPending = actionStatus === "pending"
  const isPlaceholder = event.isPlaceholder

  // Determine if edit should be shown - only for posts with content, not placeholders or engagement actions
  const isEngagementAction = [
    "reply",
    "comment",
    "repost",
    "like",
    "upvote",
    "downvote",
    "quote",
  ].includes(event.type)
  const canEdit =
    event.type === "post" && !isPlaceholder && event.content && actionStatus !== "approved"

  // Watch for when placeholder content is generated
  useEffect(() => {
    if (isGenerating && action && isPollingRef.current) {
      const actionData = action.data as any
      const stillPlaceholder =
        actionData && typeof actionData === "object" && Boolean(actionData.placeholder)

      if (!stillPlaceholder) {
        // Content generated!
        setIsGenerating(false)
        isPollingRef.current = false
        if (pollingRef.current) {
          clearTimeout(pollingRef.current)
          pollingRef.current = null
        }
      }
    }
  }, [action, isGenerating])

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearTimeout(pollingRef.current)
      }
      isPollingRef.current = false
    }
  }, [])

  const getEventColorClass = () => {
    switch (event.type) {
      case "post":
        // 🟦 Original Posts - Blue
        return "bg-blue-500/20 text-blue-600 dark:text-blue-400"
      case "reply":
      case "quote":
      case "comment":
        // 🟩 Replies/Comments - Green
        return "bg-green-500/20 text-green-600 dark:text-green-400"
      case "repost":
      case "like":
      case "upvote":
      case "downvote":
        // 🟧 Engagements/Reposts - Orange
        return "bg-orange-500/20 text-orange-600 dark:text-orange-400"
      default:
        return "bg-gray-500/20 text-gray-600 dark:text-gray-400"
    }
  }

  const getTypeLabel = () => {
    switch (event.type) {
      case "post":
        return "Original Post"
      case "reply":
        return "Reply"
      case "comment":
        return "Comment"
      case "quote":
        return "Quote Tweet"
      case "repost":
        return "Repost"
      case "like":
        return "Like"
      case "upvote":
        return "Upvote"
      case "downvote":
        return "Downvote"
      default:
        return event.type
    }
  }

  const getTypeIcon = () => {
    switch (event.type) {
      case "post":
        return <MessageSquareIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" /> // 🟦 Original Posts
      case "reply":
      case "comment":
        return <MessageSquareIcon className="h-4 w-4 text-green-600 dark:text-green-400" /> // 🟩 Replies/Comments
      case "quote":
        return <RepeatIcon className="h-4 w-4 text-green-600 dark:text-green-400" /> // 🟩 Replies/Comments
      case "repost":
      case "like":
        return <HeartIcon className="h-4 w-4 text-orange-600 dark:text-orange-400" /> // 🟧 Engagements/Reposts
      case "upvote":
        return <ArrowUpIcon className="h-4 w-4 text-orange-600 dark:text-orange-400" /> // 🟧 Engagements/Reposts
      case "downvote":
        return <ArrowDownIcon className="h-4 w-4 text-orange-600 dark:text-orange-400" /> // 🟧 Engagements/Reposts
      default:
        return null
    }
  }

  // Handle popover open - trigger generation for placeholders
  const handleOpenChange = async (open: boolean) => {
    setIsOpen(open)

    // When opening a placeholder, trigger generation only for post types
    // Engagement actions (reply, comment, like, etc.) don't need content generation
    const isEngagementAction = [
      "reply",
      "comment",
      "repost",
      "like",
      "upvote",
      "downvote",
      "quote",
    ].includes(event.type)
    const shouldGenerate =
      open &&
      isPlaceholder &&
      !isGenerating &&
      !isPollingRef.current &&
      !isEngagementAction &&
      event.type === "post"

    if (shouldGenerate) {
      setIsGenerating(true)
      isPollingRef.current = true
      try {
        await generateCalendarEntry(event.id)

        // Poll for content updates
        let pollCount = 0
        const maxPolls = 20 // 20 polls * 1.5s = 30 seconds max
        const pollInterval = 1500

        const pollForContent = async () => {
          // Check if we should stop polling using ref to avoid closure issues
          if (!isPollingRef.current || pollCount >= maxPolls) {
            setIsGenerating(false)
            isPollingRef.current = false
            if (pollingRef.current) {
              clearTimeout(pollingRef.current)
              pollingRef.current = null
            }
            return
          }

          pollCount++
          try {
            const updatedAction = await getActionInfo(event.id)

            // Update only this specific action in calendarData
            setCalendarData((prev) => ({
              ...prev,
              scheduledActions: prev.scheduledActions.map((a) =>
                a.id === event.id ? updatedAction : a,
              ),
            }))
          } catch (error) {
            // If fetch fails, continue polling (might be transient network issue)
            console.error("Failed to fetch action info during polling", {
              actionId: event.id,
              error: error instanceof Error ? error.message : String(error),
            })
          }

          // Continue polling if still active - useEffect will detect when content is ready
          if (isPollingRef.current && pollCount < maxPolls) {
            pollingRef.current = setTimeout(pollForContent, pollInterval)
          } else {
            setIsGenerating(false)
            isPollingRef.current = false
            if (pollingRef.current) {
              clearTimeout(pollingRef.current)
              pollingRef.current = null
            }
          }
        }

        // Start polling after a short delay
        pollingRef.current = setTimeout(pollForContent, pollInterval)
      } catch (error) {
        setIsGenerating(false)
        isPollingRef.current = false
        if (pollingRef.current) {
          clearTimeout(pollingRef.current)
          pollingRef.current = null
        }
        toast({
          title: "Failed to generate content",
          description: error instanceof Error ? error.message : "Please try again",
          variant: "destructive",
        })
      }
    } else if (!open && pollingRef.current) {
      // Stop polling when popover closes
      isPollingRef.current = false
      clearTimeout(pollingRef.current)
      pollingRef.current = null
      setIsGenerating(false)
    }
  }

  // Handle edit dialog open
  const handleEditOpen = () => {
    setEditContent(event.content || "")
    setIsEditOpen(true)
    setIsOpen(false) // Close popover when opening edit dialog
  }

  // Handle edit save
  const handleEditSave = async () => {
    if (!action || !editContent.trim()) return

    setIsSaving(true)
    try {
      const { data, error } = await updateActionContent(
        action.id,
        editContent.trim(),
        event.type as "post" | "reply" | "quote",
        0, // selectedIndex
      )

      if (error || !data) {
        toast({
          title: "Failed to update content",
          description: error || "Please try again",
          variant: "destructive",
        })
        return
      }

      // Refresh calendar data to show updated content
      await fetchScheduledActions(true)

      toast({
        title: "Content updated",
        description: "The post content has been updated successfully.",
      })

      setIsEditOpen(false)
    } catch (error) {
      toast({
        title: "Failed to update content",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  // Handle approve
  const handleApprove = async () => {
    if (!action || actionStatus === "approved" || actionStatus === "rejected") return

    setIsApproving(true)
    try {
      await approveCalendarEntry(action.id)

      // Refresh calendar data
      await fetchScheduledActions(true)

      toast({
        title: "Action approved",
        description: "The action has been approved successfully.",
      })

      setIsOpen(false)
    } catch (error) {
      toast({
        title: "Failed to approve action",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsApproving(false)
    }
  }

  // Handle reject
  const handleReject = async () => {
    if (!action || actionStatus === "rejected") return

    setIsRejecting(true)
    try {
      await rejectCalendarEntry(action.id, "Rejected from calendar")

      // Refresh calendar data
      await fetchScheduledActions(true)

      toast({
        title: "Action rejected",
        description: "The action has been rejected.",
      })

      setIsOpen(false)
    } catch (error) {
      toast({
        title: "Failed to reject action",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsRejecting(false)
    }
  }

  const style = {
    opacity: isDragging ? 0.5 : 1,
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
  }

  return (
    <>
      <Popover open={isOpen} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <div
            ref={setNodeRef}
            data-event-item
            className={cn(
              "flex w-full cursor-pointer items-center gap-1 truncate rounded px-1.5 py-0.5 text-left text-xs transition-opacity hover:opacity-80",
              getEventColorClass(),
            )}
            style={style}
            onClick={(e) => e.stopPropagation()}
          >
            <span className="flex-1 truncate">
              {format(event.startTime, "h:mm a")} - {event.title}
            </span>
            {/* Drag handle – invisible but functional */}
            <span
              {...listeners}
              {...attributes}
              onClick={(e) => e.stopPropagation()}
              className="h-3 w-3 shrink-0 cursor-grab opacity-0 active:cursor-grabbing"
              aria-label="Drag handle"
            >
              <GripVertical className="h-3 w-3" />
            </span>
          </div>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-4" align="start" onClick={(e) => e.stopPropagation()}>
          <div className="space-y-3">
            {/* Header with Type Badge */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <div className="mb-1 flex items-center gap-2">
                  {getTypeIcon()}
                  <span
                    className={cn(
                      "rounded px-2 py-0.5 text-xs font-semibold",
                      event.type === "post" && "bg-blue-500/20 text-blue-700 dark:text-blue-400", // 🟦 Original Posts
                      ["reply", "quote", "comment"].includes(event.type) &&
                        "bg-green-500/20 text-green-700 dark:text-green-400", // 🟩 Replies/Comments
                      ["repost", "like", "upvote", "downvote"].includes(event.type) &&
                        "bg-orange-500/20 text-orange-700 dark:text-orange-400", // 🟧 Engagements/Reposts
                      ![
                        "post",
                        "reply",
                        "quote",
                        "comment",
                        "repost",
                        "like",
                        "upvote",
                        "downvote",
                      ].includes(event.type) && "bg-gray-500/20 text-gray-700 dark:text-gray-400",
                    )}
                  >
                    {getTypeLabel()}
                  </span>
                  {event.platform && (
                    <span className="text-muted-foreground text-xs capitalize">
                      • {event.platform}
                    </span>
                  )}
                </div>
                <div className="text-base font-medium">{event.title}</div>
              </div>
            </div>

            {/* Date & Time */}
            <div className="text-muted-foreground flex items-center gap-2 text-xs">
              <ClockIcon className="h-3.5 w-3.5" />
              <span>{format(event.startTime, "EEEE, MMMM d, yyyy 'at' h:mm a")}</span>
            </div>

            {/* Generating state for placeholders - only for posts */}
            {isPlaceholder && isGenerating && event.type === "post" && (
              <div className="bg-muted/50 text-foreground border-border/50 flex items-center gap-2 rounded border p-2 text-sm">
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Loading content...</span>
              </div>
            )}

            {/* Content Preview or Engagement Message */}
            {!isPlaceholder && event.content && (
              <div className="bg-muted/50 text-foreground border-border/50 rounded border p-2 text-sm">
                <div className="line-clamp-3">{event.content}</div>
              </div>
            )}
            {isPlaceholder &&
              ["reply", "comment", "repost", "like", "upvote", "downvote", "quote"].includes(
                event.type,
              ) && (
                <div className="bg-muted/50 text-foreground border-border/50 rounded border p-2 text-sm italic">
                  Target to be discovered at execution time
                </div>
              )}
            {!isPlaceholder &&
              !event.content &&
              ["reply", "comment", "repost", "like", "upvote", "downvote", "quote"].includes(
                event.type,
              ) && (
                <div className="bg-muted/50 text-foreground border-border/50 rounded border p-2 text-sm italic">
                  Engagement action - target to be discovered at execution time
                </div>
              )}

            {/* Divider */}
            <div className="border-t" />

            {/* Actions */}
            <div className="flex flex-col gap-2">
              {/* Approve/Reject buttons - show for all actions (including placeholders and engagement actions) */}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={handleApprove}
                  disabled={
                    isApproving ||
                    isRejecting ||
                    isGenerating ||
                    actionStatus === "approved" ||
                    actionStatus === "rejected"
                  }
                  loading={isApproving}
                >
                  Approve
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  className="flex-1"
                  onClick={handleReject}
                  disabled={
                    isApproving || isRejecting || isGenerating || actionStatus === "rejected"
                  }
                  loading={isRejecting}
                >
                  Reject
                </Button>
              </div>

              {/* Edit and Cancel buttons */}
              <div className="flex gap-2">
                {canEdit && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={handleEditOpen}
                    disabled={isGenerating || isApproving || isRejecting}
                  >
                    <PencilIcon className="mr-1 h-3 w-3" />
                    Edit
                  </Button>
                )}
                <Button
                  variant="destructive"
                  size="sm"
                  className={canEdit ? "flex-1" : "w-full"}
                  onClick={() => {
                    onCancel(event)
                    setIsOpen(false)
                  }}
                  disabled={isGenerating || isApproving || isRejecting}
                >
                  <XIcon className="mr-1 h-3 w-3" />
                  {isPending
                    ? `Cancel ${event.type === "post" ? "Post" : event.type === "reply" ? "Reply" : event.type === "comment" ? "Comment" : "Action"}`
                    : `Cancel Scheduled ${event.type === "post" ? "Post" : event.type === "reply" ? "Reply" : event.type === "comment" ? "Comment" : "Action"}`}
                </Button>
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[600px]" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Edit Post Content</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4" onClick={(e) => e.stopPropagation()}>
            <div className="space-y-2">
              <label className="text-sm font-medium">Content</label>
              <Textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onFocus={(e) => e.stopPropagation()}
                placeholder="Enter post content..."
                className="min-h-[200px]"
                disabled={isSaving}
              />
            </div>
          </div>
          <DialogFooter onClick={(e) => e.stopPropagation()}>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button
              onClick={handleEditSave}
              disabled={isSaving || !editContent.trim()}
              loading={isSaving}
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
