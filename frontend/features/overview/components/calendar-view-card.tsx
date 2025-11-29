"use client"

import { useState, useRef, useEffect } from "react"
import { format, addDays, startOfDay, addHours, isSameDay, addWeeks, subWeeks } from "date-fns"
import { ChevronLeftIcon, ChevronRightIcon, InfoIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { AGENT_ACTION_REJECT_URL } from "@/constants/api"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"

interface CalendarEvent {
  id: string
  title: string
  startTime: Date
  endTime: Date
  type: "post" | "quote" | "reply" | "like" | "repost" | "comment" | "upvote" | "downvote" | "sync" | "report" | "task"
  agentId?: string
  platform?: "twitter" | "instagram" | "linkedin" | "reddit"
}

interface CalendarViewCardProps {
  events?: CalendarEvent[]
  onEventUpdate?: () => void  // Callback to refresh data after cancellation
}

// Mobile event component
function MobileEventItem({ event, onEventUpdate }: { event: CalendarEvent; onEventUpdate?: () => void }) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  
  const getEventColorClass = () => {
    switch (event.type) {
      case "post":
        return "bg-purple-500/20 text-purple-600 dark:text-purple-400 border-purple-500/40"
      case "reply":
      case "quote":
      case "comment":
        return "bg-blue-500/20 text-blue-600 dark:text-blue-400 border-blue-500/40"
      case "repost":
      case "like":
      case "upvote":
        return "bg-green-500/20 text-green-600 dark:text-green-400 border-green-500/40"
      case "downvote":
        return "bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/40"
      case "sync":
        return "bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 border-yellow-500/40"
      case "report":
        return "bg-orange-500/20 text-orange-600 dark:text-orange-400 border-orange-500/40"
      case "task":
        return "bg-pink-500/20 text-pink-600 dark:text-pink-400 border-pink-500/40"
      default:
        return "bg-gray-500/20 text-gray-600 dark:text-gray-400 border-gray-500/40"
    }
  }
  
  const handleCancel = async () => {
    setIsLoading(true)
    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_REJECT_URL(event.id), {
        method: "POST",
        body: JSON.stringify({
          rejectionReason: "Cancelled from calendar",
        }),
      })
      if (!res.ok) {
        throw new Error("Failed to cancel scheduled action")
      }
      
      toast({
        title: "Scheduled action cancelled",
        description: "The action has been cancelled successfully",
      })
      
      // Refresh the page to update the calendar
      if (onEventUpdate) {
        onEventUpdate()
      } else {
        router.refresh()
      }
      
      setIsOpen(false)
    } catch (error) {
      toast({
        title: "Failed to cancel action",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }
  
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          className={`w-full p-2 rounded-lg text-xs font-medium transition-all border ${getEventColorClass()} flex items-center justify-between gap-2`}
        >
          <span className="truncate flex-1 text-left">
            {event.title}
          </span>
          <span className="text-xs opacity-75 shrink-0">
            {format(event.startTime, "h:mm a")}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-48 p-2" 
        align="start"
        onOpenAutoFocus={(e) => {
          try {
            const target = e.currentTarget as HTMLElement | null
            if (!target) {
              e.preventDefault()
              return
            }
            // Allow default focus behavior if safe
            const firstFocusable = target.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
            if (!firstFocusable) {
              e.preventDefault()
            }
          } catch (error) {
            // Prevent focus if any error occurs
            e.preventDefault()
          }
        }}
      >
        <div className="space-y-2">
          <div className="text-sm font-medium">{event.title}</div>
          <div className="text-xs text-muted-foreground">
            {format(event.startTime, "h:mm a")}
          </div>
          <Button
            variant="destructive"
            size="sm"
            className="w-full"
            onClick={handleCancel}
            loading={isLoading}
          >
            <XIcon className="h-3 w-3 mr-1" />
            Cancel
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

// Reusable event component
function CalendarEventItem({ event, onEventUpdate, index = 0 }: { event: CalendarEvent; onEventUpdate?: () => void; index?: number }) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  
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
      case "sync":
        return "bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 hover:bg-yellow-500/30 border-yellow-500/40"
      case "report":
        return "bg-orange-500/20 text-orange-600 dark:text-orange-400 hover:bg-orange-500/30 border-orange-500/40"
      case "task":
        return "bg-pink-500/20 text-pink-600 dark:text-pink-400 hover:bg-pink-500/30 border-pink-500/40"
      default:
        return "bg-gray-500/20 text-gray-600 dark:text-gray-400 hover:bg-gray-500/30 border-gray-500/40"
    }
  }
  
  const handleCancel = async () => {
    setIsLoading(true)
    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_REJECT_URL(event.id), {
        method: "POST",
        body: JSON.stringify({
          rejectionReason: "Cancelled from calendar",
        }),
      })
      if (!res.ok) {
        throw new Error("Failed to cancel scheduled action")
      }
      
      toast({
        title: "Scheduled action cancelled",
        description: "The action has been cancelled successfully",
      })
      
      // Refresh the page to update the calendar
      if (onEventUpdate) {
        onEventUpdate()
      } else {
        router.refresh()
      }
      
      setIsOpen(false)
    } catch (error) {
      toast({
        title: "Failed to cancel action",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }
  
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          className={`absolute inset-x-1 p-1.5 rounded text-xs font-medium cursor-pointer transition-all border ${getEventColorClass()} shadow-sm hover:shadow-md truncate overflow-hidden whitespace-nowrap`}
          style={{
            top: `${1 + index * 20}px`,
            zIndex: 10 + index
          }}
        >
          <span className="block truncate px-1">
            {event.title}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-48 p-2" 
        align="start"
        onOpenAutoFocus={(e) => {
          // Prevent auto-focus if element might not exist yet
          // This prevents "Cannot read properties of null (reading 'focus')" errors
          try {
            const target = e.currentTarget as HTMLElement | null
            if (!target) {
              e.preventDefault()
              return
            }
            // Allow default focus behavior if safe
            const firstFocusable = target.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
            if (!firstFocusable) {
              e.preventDefault()
            }
          } catch (error) {
            // Prevent focus if any error occurs
            e.preventDefault()
          }
        }}
      >
        <div className="space-y-2">
          <div className="text-sm font-medium">{event.title}</div>
          <div className="text-xs text-muted-foreground">
            {format(event.startTime, "h:mm a")}
          </div>
          <Button
            variant="destructive"
            size="sm"
            className="w-full"
            onClick={handleCancel}
            loading={isLoading}
          >
            <XIcon className="h-3 w-3 mr-1" />
            Cancel
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function CalendarViewCard({ events = [], onEventUpdate }: CalendarViewCardProps) {
  const [currentWeekStart, setCurrentWeekStart] = useState(new Date())
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  
  // Always start from today and show 7 days
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i))
  
  // Generate all 24 hours for the day
  const allHours = Array.from({ length: 24 }, (_, i) => i)
  
  const formatHour = (hour: number) => {
    if (hour === 0) return "12am"
    if (hour === 12) return "12pm"
    return hour > 12 ? `${hour - 12}pm` : `${hour}am`
  }
  
  // Navigate weeks
  const goToPreviousWeek = () => {
    setCurrentWeekStart(prev => subWeeks(prev, 1))
  }
  
  const goToNextWeek = () => {
    setCurrentWeekStart(prev => addWeeks(prev, 1))
  }
  
  const goToToday = () => {
    setCurrentWeekStart(new Date())
  }
  
  // Scroll to current hour on mount and update current time
  const [currentTime, setCurrentTime] = useState(new Date())
  
  useEffect(() => {
    if (scrollContainerRef.current) {
      const now = new Date()
      const currentHour = now.getHours()
      const currentMinutes = now.getMinutes()
      const hourHeight = 60 // height of each hour slot
      
      // Calculate exact position of current time
      const currentTimePosition = (currentHour + currentMinutes / 60) * hourHeight
      
      // Get the container height to center the view
      const containerHeight = scrollContainerRef.current.clientHeight
      
      // Calculate scroll position to center the current time indicator
      const scrollPosition = Math.max(0, currentTimePosition - containerHeight / 2)
      
      scrollContainerRef.current.scrollTop = scrollPosition
    }
    
    // Update current time every minute
    const interval = setInterval(() => {
      setCurrentTime(new Date())
    }, 60000) // Update every minute
    
    return () => clearInterval(interval)
  }, [])

  const displayEvents = events
  const today = new Date()

  return (
    <div className="bg-card rounded-lg border p-3 sm:p-4 h-full flex flex-col relative">
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <Tooltip>
          <TooltipTrigger asChild>
            <button className="absolute top-3 left-3 text-muted-foreground hover:text-foreground transition-colors">
              <InfoIcon className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent variant="outline" side="bottom" sideOffset={8}>
            Your scheduled posts appear here.<br />
            When you approve an action with a scheduled time,<br />
            it will show up on this calendar as a 15-minute block.
          </TooltipContent>
        </Tooltip>
        
        <div className="absolute left-1/2 transform -translate-x-1/2">
          <h3 className="font-semibold text-sm sm:text-base">{format(currentWeekStart, "MMMM yyyy")}</h3>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={goToToday}
            className="h-7 sm:h-8 px-1.5 sm:px-2 text-xs"
            disabled={isSameDay(currentWeekStart, today)}
          >
            Today
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={goToPreviousWeek}
            className="h-7 sm:h-8 w-7 sm:w-8"
          >
            <ChevronLeftIcon className="h-3.5 sm:h-4 w-3.5 sm:w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={goToNextWeek}
            className="h-7 sm:h-8 w-7 sm:w-8"
          >
            <ChevronRightIcon className="h-3.5 sm:h-4 w-3.5 sm:w-4" />
          </Button>
        </div>
      </div>
      
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Day headers */}
        <div className="hidden md:grid grid-cols-8 gap-0 mb-2">
          <div className="w-16"></div> {/* Spacer for time column */}
          {weekDays.map((day) => {
            const isToday = isSameDay(day, today)
            
            return (
              <div key={day.toISOString()} className="text-center px-2">
                <div className="text-xs text-muted-foreground">
                  {format(day, "EEE")}
                </div>
                <div className={`text-sm font-medium ${isToday ? "text-foreground" : "text-muted-foreground"}`}>
                  {format(day, "d")}
                </div>
              </div>
            )
          })}
        </div>
        
        {/* Mobile view - show all 7 days in a compact format */}
        <div className="md:hidden flex-1 overflow-y-auto">
          <div className="space-y-3">
            {weekDays.map((day) => {
              const isToday = isSameDay(day, today)
              const dayEvents = displayEvents.filter(event => isSameDay(event.startTime, day))
              
              return (
                <div key={day.toISOString()} className="border-b border-muted pb-3 last:border-0">
                  <div className="flex items-center justify-between px-3 mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`text-xs font-medium ${isToday ? "text-primary" : "text-muted-foreground"}`}>
                        {format(day, "EEE")}
                      </div>
                      <div className={`text-sm font-semibold ${isToday ? "bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center" : "text-muted-foreground"}`}>
                        {format(day, "d")}
                      </div>
                    </div>
                    {isToday && (
                      <span className="text-xs font-medium text-primary">Today</span>
                    )}
                  </div>
                  
                  {dayEvents.length > 0 ? (
                    <div className="space-y-2 px-3">
                      {dayEvents.map((event) => (
                        <MobileEventItem key={event.id} event={event} onEventUpdate={onEventUpdate} />
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground px-3">No events</div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        
        {/* Desktop view - existing grid */}
        <div 
          ref={scrollContainerRef}
          className="hidden md:block flex-1 overflow-y-auto overflow-x-hidden"
        >
          <div className="relative">
            {/* Current time indicator - using grid for precise alignment */}
            <div 
              className="absolute z-10 pointer-events-none grid grid-cols-8 gap-0 w-full"
              style={{
                top: `${(currentTime.getHours() + currentTime.getMinutes() / 60) * 60}px`,
                height: '2px'
              }}
            >
              {/* Time column spacer */}
              <div className="w-16"></div>
              
              {/* Day columns */}
              {weekDays.map((day, dayIndex) => (
                <div 
                  key={`time-indicator-${dayIndex}`}
                  className="relative"
                >
                  {isSameDay(day, currentTime) && (
                    <>
                      {/* Horizontal line */}
                      <div className="absolute inset-0 bg-purple-500" />
                      {/* Circle indicator at the start */}
                      <div className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 bg-purple-500 rounded-full" />
                    </>
                  )}
                </div>
              ))}
            </div>
            
            {/* Time slots */}
            {allHours.map((hour) => (
              <div key={hour} className="grid grid-cols-8 gap-0 h-[60px] border-t border-muted">
                {/* Time label */}
                <div className="w-16 text-sm text-muted-foreground text-right pr-3 pt-2">
                  {formatHour(hour)}
                </div>
                
                {/* Day columns with vertical dashed lines */}
                {weekDays.map((day, dayIndex) => (
                  <div 
                    key={`${hour}-${dayIndex}`} 
                    className="relative border-l border-dashed border-muted"
                  >
                    {/* Events for this hour */}
                    {displayEvents
                      .filter(event => 
                        isSameDay(event.startTime, day) && 
                        event.startTime.getHours() === hour
                      )
                      .map((event, idx) => (
                        <CalendarEventItem key={event.id} event={event} onEventUpdate={onEventUpdate} index={idx} />
                      ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}