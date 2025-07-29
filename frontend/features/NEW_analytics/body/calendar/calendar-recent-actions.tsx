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
import { AGENT_ACTION_APPROVE_URL, AGENT_ACTION_REJECT_URL } from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import { actionsTable, InferSelectModel, TwitterPostData, TwitterReplyData, TwitterQuoteData } from "@squib/db"
import { trackContentInteraction } from "@/lib/posthog-product-events"
import { format } from "date-fns"
import { CalendarIcon, XIcon, ZapOffIcon, RefreshCwIcon } from "lucide-react"
import { useState, useEffect, useCallback } from "react"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import CalendarAICreatePost from "./calendar-ai-create-post"

export default function CalendarRecentActions() {
  const { 
    calendarData, 
    fetchPendingActions, 
    loadMorePendingActions, 
    refreshCalendarData, 
    updateActionStatus,
    agentData 
  } = useAgentAnalytics()
  
  // Initialize pending actions on mount
  useEffect(() => {
    fetchPendingActions(0, false)
  }, [fetchPendingActions])
  
  // Auto-load more when running low on pending actions
  useEffect(() => {
    if (calendarData.pendingActions.length < 5 && calendarData.hasMorePending && !calendarData.isCalendarLoading) {
      loadMorePendingActions()
    }
  }, [calendarData.pendingActions.length, calendarData.hasMorePending, calendarData.isCalendarLoading, loadMorePendingActions])
  
  // Manual refresh function
  const handleRefresh = useCallback(() => {
    refreshCalendarData()
  }, [refreshCalendarData])
  
  // Listen for actions being cancelled and returned to pending
  useEffect(() => {
    const handleActionCancelled = (event: CustomEvent) => {
      const { actionId, newStatus } = event.detail
      
      if (newStatus === "pending") {
        // Refresh the pending actions to include the newly cancelled action
        handleRefresh()
      }
    }
    
    window.addEventListener('calendar-action-cancelled', handleActionCancelled as EventListener)
    
    return () => {
      window.removeEventListener('calendar-action-cancelled', handleActionCancelled as EventListener)
    }
  }, [handleRefresh])
  
  return (
    <div className="flex flex-col gap-4 h-full overflow-y-auto">
      <div className="flex-shrink-0">
        <CalendarAICreatePost />
      </div>
      
      <div className="bg-card rounded-lg border flex flex-col flex-1 min-h-[400px]">
        <div className="px-4 py-3 border-b flex-shrink-0 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-base">Actions to Schedule</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Schedule pending actions to your calendar ({calendarData.totalPendingCount} total pending)
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={calendarData.isCalendarLoading}
            className="h-8 w-8 p-0"
          >
            <RefreshCwIcon className={`h-4 w-4 ${calendarData.isCalendarLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          {calendarData.isCalendarLoading ? (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center p-6">
              <RefreshCwIcon className="h-6 w-6 text-muted-foreground animate-spin mb-3" />
              <p className="text-sm font-medium text-muted-foreground mb-1">Loading pending actions...</p>
            </div>
          ) : calendarData.pendingActions.length === 0 ? (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center p-6">
              <div className="rounded-full bg-muted/50 p-3 mb-3">
                <ZapOffIcon className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium text-muted-foreground mb-1">No pending actions</p>
              <p className="text-xs text-muted-foreground">
                Your agent hasn't generated any actions that need scheduling yet.
              </p>
            </div>
          ) : (
            <div className="flex flex-col">
              {calendarData.pendingActions.map((action) => (
                <ActionItem 
                  key={action.id} 
                  action={action} 
                  agentId={agentData.id}
                  onStatusUpdate={updateActionStatus}
                />
              ))}
              
              {/* Load more button */}
              {calendarData.hasMorePending && (
                <div className="p-3 border-t">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={loadMorePendingActions}
                    disabled={calendarData.isCalendarLoading}
                    className="w-full"
                  >
                    {calendarData.isCalendarLoading ? (
                      <>
                        <RefreshCwIcon className="h-4 w-4 mr-2 animate-spin" />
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
  onStatusUpdate 
}: { 
  action: InferSelectModel<typeof actionsTable>
  agentId: string
  onStatusUpdate: (actionId: string, status: "scheduled" | "rejected", postAt?: Date) => void
}) {
  const [isScheduleOpen, setIsScheduleOpen] = useState(false)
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
      default:
        return type.toUpperCase()
    }
  }

  const getActionContent = (action: InferSelectModel<typeof actionsTable>): string => {
    if (!action.data) return "No content"
    
    const data = action.data as TwitterPostData | TwitterReplyData | TwitterQuoteData
    
    if (action.type === "post" && data.content) {
      if (typeof data.content === "string") {
        return data.content
      } else if (typeof data.content === "object" && data.content.text) {
        return data.content.text
      }
    } else if ((action.type === "reply" || action.type === "quote") && typeof data.content === "string") {
      return data.content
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
      'approved',
      action.type === 'post' ? 'post' : action.type === 'reply' ? 'reply' : 'quote',
      agentId
    )
    
    setIsLoading(true)
    setIsScheduleOpen(false)
    
    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_APPROVE_URL(action.id), {
        method: "POST",
        body: JSON.stringify({
          time: postDate.toISOString(),
        }),
      })
      if (!res.ok) {
        throw new Error("Failed to schedule action")
      }
      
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
      'rejected',
      action.type === 'post' ? 'post' : action.type === 'reply' ? 'reply' : 'quote',
      agentId
    )
    
    setIsLoading(true)
    
    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_REJECT_URL(action.id), {
        method: "POST",
        body: JSON.stringify({
          rejectionReason: "Rejected from calendar",
        }),
      })
      if (!res.ok) {
        throw new Error("Failed to reject action")
      }
      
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
    <div className="border-b border-border/30 last:border-b-0">
      <div className="p-4 flex items-start gap-3">
        <div className="flex-shrink-0">
          <div className="bg-primary/10 text-primary px-2 py-1 rounded text-xs font-semibold">
            {getActionTypeLabel(action.type)}
          </div>
        </div>
        
        <div className="flex-1 min-w-0">
          <p className="text-sm text-foreground mb-2 line-clamp-3">
            {truncatedContent}
          </p>
          <p className="text-xs text-muted-foreground">
            Created {format(action.createdAt, "MMM d, h:mm a")}
          </p>
        </div>
        
        <div className="flex-shrink-0 flex gap-2">
          <Dialog open={isScheduleOpen} onOpenChange={setIsScheduleOpen}>
            <DialogTrigger asChild>
              <Button size="sm" disabled={isLoading}>
                Schedule
              </Button>
            </DialogTrigger>
            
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
          
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReject}
            disabled={isLoading}
          >
            <XIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}