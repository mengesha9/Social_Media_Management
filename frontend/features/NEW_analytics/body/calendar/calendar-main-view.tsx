"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { format, addDays, startOfDay, addHours, isSameDay, addWeeks, subWeeks, startOfWeek, addMonths, subMonths, getDaysInMonth, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth } from "date-fns"
import { ChevronLeftIcon, ChevronRightIcon, XIcon, CalendarIcon, PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { AGENT_ACTION_CANCEL_URL } from "@/constants/api"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { actionsTable, InferSelectModel, TwitterPostData, TwitterReplyData, TwitterQuoteData } from "@squib/db"
import { cn } from "@/utils/ui/utils"
import CalendarEventDialog from "./calendar-event-dialog"

type ViewMode = "week" | "month"

interface CalendarEvent {
  id: string
  title: string
  startTime: Date
  endTime: Date
  type: "post" | "reply" | "quote" | "repost" | "like" | "comment" | "upvote" | "downvote"
  agentId?: string
  content?: string
}

function transformActionToCalendarEvent(action: InferSelectModel<typeof actionsTable>): CalendarEvent | null {
  if (!action.postAt || action.status !== "scheduled") return null
  
  const data = action.data as TwitterPostData | TwitterReplyData | TwitterQuoteData
  
  let title = ""
  let content = ""
  
  switch (action.type as string) {
    case "post":
      const postData = data as any
      // Handle Reddit posts with title
      if (postData.title) {
        content = postData.title + (postData.content ? `: ${postData.content}` : "")
        title = postData.title.length > 30 ? postData.title.substring(0, 30) + "..." : postData.title
      } else {
        content = typeof postData.content === 'string' 
          ? postData.content 
          : postData.content?.text || ""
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
  
  return {
    id: action.id,
    title,
    content,
    startTime: action.postAt,
    endTime: new Date(action.postAt.getTime() + 15 * 60 * 1000), // 15 minutes
    type: action.type as CalendarEvent["type"],
    agentId: action.agentId,
  }
}

export default function CalendarMainView() {
  const { calendarData, fetchScheduledActions, updateActionStatus, agentData } = useAgentAnalytics()
  const router = useRouter()
  const [viewMode, setViewMode] = useState<ViewMode>("week")
  const [currentDate, setCurrentDate] = useState(startOfDay(new Date()))
  const [currentTime, setCurrentTime] = useState(new Date())
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const refetchTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  
  // Initialize calendar data on mount
  useEffect(() => {
    fetchScheduledActions()
  }, [fetchScheduledActions])
  
  // Transform scheduled actions into calendar events
  const events = calendarData.scheduledActions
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
    
    window.addEventListener('calendar-action-scheduled', handleActionScheduled as EventListener)
    window.addEventListener('calendar-action-cancelled', handleActionCancelled as EventListener)
    
    return () => {
      window.removeEventListener('calendar-action-scheduled', handleActionScheduled as EventListener)
      window.removeEventListener('calendar-action-cancelled', handleActionCancelled as EventListener)
      
      // Cleanup timeout
      if (refetchTimeoutRef.current) {
        clearTimeout(refetchTimeoutRef.current)
      }
    }
  }, [fetchScheduledActions, updateActionStatus])
  
  const handleCancelEvent = async (event: CalendarEvent) => {
    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_CANCEL_URL(event.id), {
        method: "POST",
      })
      if (!res.ok) {
        const errorText = await res.text()
        
        // Handle specific error cases
        if (res.status === 404) {
          throw new Error("This scheduled action no longer exists")
        } else if (res.status === 400) {
          throw new Error(errorText || "This action cannot be cancelled")
        } else if (res.status === 410) {
          throw new Error("This action was scheduled in the past and may have already posted")
        } else {
          throw new Error("Failed to cancel scheduled action")
        }
      }
      
      // Update through the provider
      updateActionStatus(event.id, "pending")
      
      toast({
        title: "Action cancelled",
        description: "The scheduled action has been cancelled and returned to pending",
      })
    } catch (error) {
      toast({
        title: "Failed to cancel action",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    }
  }
  
  const navigatePrevious = () => {
    if (viewMode === "week") {
      // In week view, we navigate by days, not weeks, since we start from today
      setCurrentDate(prev => subWeeks(prev, 1))
    } else {
      setCurrentDate(prev => subMonths(prev, 1))
    }
  }
  
  const navigateNext = () => {
    if (viewMode === "week") {
      // In week view, we navigate by days, not weeks, since we start from today
      setCurrentDate(prev => addWeeks(prev, 1))
    } else {
      setCurrentDate(prev => addMonths(prev, 1))
    }
  }
  
  const goToToday = () => {
    setCurrentDate(new Date())
  }
  
  const handleEmptySlotClick = (date: Date) => {
    setSelectedDate(date)
    setIsEventDialogOpen(true)
  }
  
  if (calendarData.isCalendarLoading) {
    return (
      <div className="bg-card rounded-lg border h-full flex flex-col">
        <div className="px-4 py-3 border-b">
          <h3 className="font-semibold text-base">Calendar</h3>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-muted-foreground">Loading scheduled actions...</div>
        </div>
      </div>
    )
  }
  
  return (
    <div className="bg-card rounded-lg border h-full flex flex-col">
      <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-start">
          <h3 className="font-semibold text-base">
            {viewMode === "week" 
              ? `${format(currentDate, "MMM d")} - ${format(addDays(currentDate, 6), "MMM d, yyyy")}`
              : format(currentDate, "MMMM yyyy")
            }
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
            <Button
              variant="ghost"
              size="icon"
              onClick={navigatePrevious}
              className="h-8 w-8"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={navigateNext}
              className="h-8 w-8"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>
        
        <div className="flex rounded-md shadow-sm justify-start sm:justify-end sm:mb-3 ml-auto">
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
      
      <div className="flex-1 overflow-hidden flex flex-col">
        {viewMode === "week" ? (
          <WeekView 
            currentDate={currentDate} 
            events={events} 
            currentTime={currentTime}
            onEventCancel={handleCancelEvent}
            onEmptySlotClick={handleEmptySlotClick}
            scrollContainerRef={scrollContainerRef}
          />
        ) : (
          <MonthView 
            currentDate={currentDate} 
            events={events}
            onEventCancel={handleCancelEvent}
            onEmptySlotClick={handleEmptySlotClick}
          />
        )}
      </div>
      
      <CalendarEventDialog
        isOpen={isEventDialogOpen}
        onOpenChange={setIsEventDialogOpen}
        selectedDate={selectedDate}
        agentId={agentData.id}
      />
    </div>
  )
}

interface ViewProps {
  currentDate: Date
  events: CalendarEvent[]
  onEventCancel: (event: CalendarEvent) => void
  onEmptySlotClick: (date: Date) => void
}

interface WeekViewProps extends ViewProps {
  currentTime: Date
  scrollContainerRef: React.RefObject<HTMLDivElement | null>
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
    columns: columns
  }))
}

function WeekView({ currentDate, events, currentTime, onEventCancel, onEmptySlotClick, scrollContainerRef }: WeekViewProps) {
  // Use currentDate as the starting point for the week
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentDate, i))
  const allHours = Array.from({ length: 24 }, (_, i) => i)
  
  const formatHour = (hour: number) => {
    if (hour === 0) return "12am"
    if (hour === 12) return "12pm"
    return hour > 12 ? `${hour - 12}pm` : `${hour}am`
  }
  
  return (
    <div className="flex flex-col h-full">
      {/* Day headers */}
      <div className="grid grid-cols-8 gap-0 border-b flex-shrink-0 lg:grid">
        <div className="w-16"></div>
        {weekDays.map((day) => {
          const isToday = isSameDay(day, new Date())
          
          return (
            <div key={day.toISOString()} className="text-center px-2 py-3 border-l">
              <div className="text-xs text-muted-foreground">
                {format(day, "EEE")}
              </div>
              <div className={cn(
                "text-sm font-medium",
                isToday ? "text-primary" : "text-foreground"
              )}>
                {format(day, "d")}
              </div>
            </div>
          )
        })}
      </div>
      
      {/* Mobile day selector */}
      <div className="lg:hidden border-b p-2 flex-shrink-0">
        <div className="flex overflow-x-auto gap-2 pb-2">
          {weekDays.map((day) => {
            const isToday = isSameDay(day, new Date())
            return (
              <button
                key={day.toISOString()}
                className={cn(
                  "flex flex-col items-center justify-center px-3 py-2 rounded-md min-w-[60px]",
                  isToday ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                )}
                onClick={() => onEmptySlotClick(day)}
              >
                <div className="text-xs">
                  {format(day, "EEE")}
                </div>
                <div className="text-sm font-medium">
                  {format(day, "d")}
                </div>
              </button>
            )
          })}
        </div>
      </div>
      
      {/* Time slots */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto min-h-0 lg:h-full lg:overflow-y-auto">
        <div className="relative">
          {/* Current time indicator */}
          {weekDays.some(day => isSameDay(day, currentTime)) && (
            <div 
              className="absolute z-20 pointer-events-none grid grid-cols-8 gap-0 w-full"
              style={{
                top: `${(currentTime.getHours() + currentTime.getMinutes() / 60) * 60}px`,
                height: '2px'
              }}
            >
              <div className="w-16"></div>
              {weekDays.map((day, dayIndex) => (
                <div key={`time-indicator-${dayIndex}`} className="relative">
                  {isSameDay(day, currentTime) && (
                    <>
                      <div className="absolute inset-0 bg-primary" />
                      <div className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 bg-primary rounded-full" />
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
          
          {/* Hour rows */}
          {allHours.map((hour) => (
            <div key={hour} className="grid grid-cols-1 lg:grid-cols-8 gap-0 h-auto lg:h-[60px] border-t">
              <div className="w-16 text-xs text-muted-foreground text-right pr-3 pt-2">
                {formatHour(hour)}
              </div>
              
              {weekDays.map((day, dayIndex) => {
                const slotDate = addHours(startOfDay(day), hour)
                const slotEvents = events.filter(event => 
                  isSameDay(event.startTime, day) && 
                  event.startTime.getHours() === hour
                )
                
                // Calculate event layout to prevent overlaps
                const eventLayout = slotEvents.length > 0 ? calculateEventLayout(slotEvents) : []
                
                return (
                  <div 
                    key={`${hour}-${dayIndex}`} 
                    className="relative border-l hover:bg-muted/20 cursor-pointer"
                    onClick={() => slotEvents.length === 0 && onEmptySlotClick(slotDate)}
                  >
                    {slotEvents.map((event, idx) => {
                      const layout = eventLayout[idx]
                      return (
                        <EventItem 
                          key={event.id} 
                          event={event} 
                          layout={layout}
                          totalColumns={eventLayout.length > 0 ? Math.max(...eventLayout.map(l => l.column)) + 1 : 1}
                          onCancel={onEventCancel}
                        />
                      )
                    })}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function MonthView({ currentDate, events, onEventCancel, onEmptySlotClick }: ViewProps) {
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
    <div className="h-full flex flex-col">
      {/* Day headers */}
      <div className="grid grid-cols-7 gap-0 border-b">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div key={day} className="text-center py-2 text-sm font-medium text-muted-foreground">
            {day}
          </div>
        ))}
      </div>
      
      {/* Calendar grid */}
      <div className="flex-1 grid grid-rows-6 gap-0">
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="grid grid-cols-7 gap-0">
            {week.map((day) => {
              const dayEvents = events.filter(event => isSameDay(event.startTime, day))
              const isCurrentMonth = isSameMonth(day, currentDate)
              const isToday = isSameDay(day, new Date())
              
              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    "border-r border-b p-2 min-h-[100px] cursor-pointer hover:bg-muted/20 relative",
                    !isCurrentMonth && "bg-muted/10",
                    isToday && "bg-primary/5"
                  )}
                  onClick={() => onEmptySlotClick(day)}
                >
                  <div className={cn(
                    "text-sm font-medium mb-1",
                    !isCurrentMonth && "text-muted-foreground",
                    isToday && "text-primary"
                  )}>
                    {format(day, "d")}
                  </div>
                  
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((event) => (
                      <MonthEventItem
                        key={event.id}
                        event={event}
                        onCancel={onEventCancel}
                      />
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="text-xs text-muted-foreground">
                        +{dayEvents.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>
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
  
  const getEventColorClass = () => {
    switch (event.type) {
      case "post":
        return "bg-purple-500/20 text-purple-600 dark:text-purple-400 hover:bg-purple-500/30 border-purple-500/40"
      case "reply":
      case "quote":
      case "comment":
        return "bg-blue-500/20 text-blue-600 dark:text-blue-400 hover:bg-blue-500/30 border-blue-500/40"
      case "repost":
      case "like":
      case "upvote":
        return "bg-green-500/20 text-green-600 dark:text-green-400 hover:bg-green-500/30 border-green-500/40"
      case "downvote":
        return "bg-red-500/20 text-red-600 dark:text-red-400 hover:bg-red-500/30 border-red-500/40"
      default:
        return "bg-gray-500/20 text-gray-600 dark:text-gray-400 hover:bg-gray-500/30 border-gray-500/40"
    }
  }
  
  // Calculate position and width based on layout
  const width = `${100 / totalColumns}%`
  const left = `${(100 / totalColumns) * layout.column}%`
  
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            "absolute p-1 rounded text-xs font-medium cursor-pointer transition-all border shadow-sm hover:shadow-md truncate overflow-hidden whitespace-nowrap",
            getEventColorClass()
          )}
          style={{
            top: '2px',
            bottom: '2px',
            left: left,
            width: `calc(${width} - 4px)`,
            marginRight: '2px',
            zIndex: 10 + layout.column
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <span className="block truncate px-1">
            {format(event.startTime, "h:mm a")} - {event.title}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" align="start" onClick={(e) => e.stopPropagation()}>
        <div className="space-y-2">
          <div className="font-medium">{event.title}</div>
          <div className="text-xs text-muted-foreground">
            {format(event.startTime, "PPP 'at' h:mm a")}
          </div>
          {event.content && (
            <div className="text-sm text-muted-foreground">
              {event.content}
            </div>
          )}
          <Button
            variant="destructive"
            size="sm"
            className="w-full"
            onClick={() => {
              onCancel(event)
              setIsOpen(false)
            }}
          >
            <XIcon className="h-3 w-3 mr-1" />
            Cancel
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

interface MonthEventItemProps {
  event: CalendarEvent
  onCancel: (event: CalendarEvent) => void
}

function MonthEventItem({ event, onCancel }: MonthEventItemProps) {
  const [isOpen, setIsOpen] = useState(false)
  
  const getEventColorClass = () => {
    switch (event.type) {
      case "post":
        return "bg-purple-500/20 text-purple-600 dark:text-purple-400"
      case "reply":
      case "quote":
      case "comment":
        return "bg-blue-500/20 text-blue-600 dark:text-blue-400"
      case "repost":
      case "like":
      case "upvote":
        return "bg-green-500/20 text-green-600 dark:text-green-400"
      case "downvote":
        return "bg-red-500/20 text-red-600 dark:text-red-400"
      default:
        return "bg-gray-500/20 text-gray-600 dark:text-gray-400"
    }
  }
  
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            "w-full text-left px-1.5 py-0.5 rounded text-xs truncate hover:opacity-80 transition-opacity",
            getEventColorClass()
          )}
          onClick={(e) => e.stopPropagation()}
        >
          {format(event.startTime, "h:mm a")} - {event.title}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" align="start" onClick={(e) => e.stopPropagation()}>
        <div className="space-y-2">
          <div className="font-medium">{event.title}</div>
          <div className="text-xs text-muted-foreground">
            {format(event.startTime, "PPP 'at' h:mm a")}
          </div>
          {event.content && (
            <div className="text-sm text-muted-foreground">
              {event.content}
            </div>
          )}
          <Button
            variant="destructive"
            size="sm"
            className="w-full"
            onClick={() => {
              onCancel(event)
              setIsOpen(false)
            }}
          >
            <XIcon className="h-3 w-3 mr-1" />
            Cancel
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}