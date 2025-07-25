"use client"

import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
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
import { CalendarIcon, XIcon, ZapOffIcon } from "lucide-react"
import { useState } from "react"
import CalendarAICreatePost from "./calendar-ai-create-post"

export default function CalendarRecentActions() {
  const { actions, setActions, agentData } = useAgentAnalytics()
  
  // Filter for pending actions only
  const pendingActions = actions.filter(action => action.status === "pending")
  
  return (
    <div className="flex flex-col gap-4 h-full overflow-y-auto">
      <div className="flex-shrink-0">
        <CalendarAICreatePost />
      </div>
      
      <div className="bg-card rounded-lg border flex flex-col flex-1 min-h-[400px]">
        <div className="px-4 py-3 border-b flex-shrink-0">
          <h3 className="font-semibold text-base">Actions to Schedule</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Schedule pending actions to your calendar</p>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          {pendingActions.length === 0 ? (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center p-6">
              <div className="rounded-full bg-muted/50 p-3 mb-3">
                <ZapOffIcon className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium text-muted-foreground mb-1">No pending actions</p>
              <p className="text-xs text-muted-foreground/80 px-2">
                Pending actions from your agent will appear here for scheduling
              </p>
            </div>
          ) : (
            <div className="flex flex-col">
              {pendingActions.map((action) => (
                <ActionItem key={action.id} action={action} agentId={agentData.id} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function ActionItem({ action, agentId }: { action: InferSelectModel<typeof actionsTable>; agentId: string }) {
  const { setActions } = useAgentAnalytics()
  const [isScheduleOpen, setIsScheduleOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [postDate, setPostDate] = useState(() => {
    const now = new Date()
    now.setHours(now.getHours() + 2)
    return now
  })
  
  const actionData = action.data as TwitterPostData | TwitterReplyData | TwitterQuoteData
  
  const getActionTypeLabel = (type: string) => {
    switch (type) {
      case "post": return "POST"
      case "reply": return "REPLY"
      case "quote": return "QUOTE"
      case "repost": return "REPOST"
      case "like": return "LIKE"
      default: return type.toUpperCase()
    }
  }
  
  const getActionContent = (): string => {
    if (!action.data) return "No content"
    
    const data = action.data as any
    
    if (action.type === "post" && data.content) {
      if (typeof data.content === "string") {
        return data.content
      } else if (data.content.text) {
        return data.content.text
      }
    } else if ((action.type === "reply" || action.type === "quote") && data.content) {
      return data.content
    }
    
    return "No content"
  }
  
  const handleSchedule = async () => {
    trackContentInteraction(
      'approved',
      action.type === 'post' ? 'post' : action.type === 'reply' ? 'reply' : 'quote',
      agentId
    )
    
    // Optimistically update the UI
    setActions((prev) => 
      prev.map((a) => 
        a.id === action.id 
          ? { ...a, status: "scheduled" as const, postAt: postDate }
          : a
      )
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
    } catch (error) {
      // Revert the optimistic update on error
      setActions((prev) => 
        prev.map((a) => 
          a.id === action.id 
            ? { ...a, status: "pending" as const, postAt: null }
            : a
        )
      )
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
    
    // Optimistically update the UI
    setActions((prev) => 
      prev.map((a) => 
        a.id === action.id 
          ? { ...a, status: "rejected" as const }
          : a
      )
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
    } catch (error) {
      // Revert the optimistic update on error
      setActions((prev) => 
        prev.map((a) => 
          a.id === action.id 
            ? { ...a, status: "pending" as const }
            : a
        )
      )
      toast({
        title: "Failed to reject action",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }
  
  const formatTime = (date: Date) => {
    const pad = (n: number) => n.toString().padStart(2, "0")
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`
  }
  
  const handleDateSelect = (selectedDate: Date | undefined) => {
    if (!selectedDate) return
    setPostDate((prev) => {
      const d = new Date(prev)
      d.setFullYear(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate())
      return d
    })
  }
  
  return (
    <div className="p-3 border-b hover:bg-muted/50 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            {getActionTypeLabel(action.type)}
          </span>
          <p className="text-sm text-foreground truncate mt-0.5">
            {getActionContent()}
          </p>
        </div>
        
        <Button
          size="icon"
          variant="ghost"
          className="h-6 w-6 flex-shrink-0"
          onClick={handleReject}
          disabled={isLoading}
        >
          <XIcon className="h-3 w-3" />
        </Button>
      </div>
      
      <div className="mt-2">
        <Dialog open={isScheduleOpen} onOpenChange={setIsScheduleOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="w-full" loading={isLoading}>
              <CalendarIcon className="h-3 w-3 mr-1" />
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
                    onSelect={handleDateSelect}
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
      </div>
    </div>
  )
}