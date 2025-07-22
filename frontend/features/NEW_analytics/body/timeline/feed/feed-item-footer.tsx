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
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import { actionsTable, InferSelectModel, TwitterPostData, TwitterReplyData, TwitterQuoteData } from "@squib/db"
import { format } from "date-fns"
import { BotIcon, CalendarIcon, SquarePenIcon, ZapIcon } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip"
import React, { useRef, useState, useEffect } from "react"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { updateActionContent } from "@/mutations/agent/updateActionContent"

export default function FeedItemFooter({
  action,
}: {
  action: InferSelectModel<typeof actionsTable>
}) {
  const { setActions } = useAgentAnalytics()
  const [isLoading, setIsLoading] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)
  const rejectionRef = useRef<HTMLInputElement>(null)
  const { agentStatus } = useAgentStatus()

  const status = agentStatus?.find((status) => status.id === action.agentId)?.status || "starting"
  const actionData = action.data as TwitterPostData | TwitterReplyData | TwitterQuoteData

  // Reset rejecting state when action status changes to rejected
  useEffect(() => {
    if (action.status === "rejected" && isRejecting) {
      setIsRejecting(false)
    }
  }, [action.status])

  const handleReject = async () => {
    const rejectionReason = rejectionRef.current?.value || undefined
    
    // Optimistically update the UI immediately
    setActions((prev) => 
      prev.map((a) => 
        a.id === action.id 
          ? { ...a, status: "rejected" as const, rejectionReason: rejectionReason || null }
          : a
      )
    )
    
    setIsLoading(true)
    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_REJECT_URL(action.id), {
        method: "POST",
        body: JSON.stringify({
          rejectionReason: rejectionReason,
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
            ? { ...a, status: "pending" as const, rejectionReason: null }
            : a
        )
      )
      toast({
        title: "Failed to reject action",
        description: "Check the agent's logs for more information",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (status === "starting" || status === "stopped") {
    return (
      <div className="flex gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button size="sm" disabled>
                Approve
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent variant="outline">
            <p>This agent is not running. Please start the agent to approve actions.</p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button variant="ghost" size="sm" disabled>
                Reject
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent variant="outline">
            <p>This agent is not running. Please start the agent to reject actions.</p>
          </TooltipContent>
        </Tooltip>
        {(action.type === "post" || action.type === "reply" || action.type === "quote") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Button variant="ghost" size="icon-sm" disabled>
                  <SquarePenIcon />
                </Button>
              </div>
            </TooltipTrigger>
            <TooltipContent variant="outline">
              <p>This agent is not running. Please start the agent to edit actions.</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    )
  }

  if (action.status === "pending") {
    return (
      <>
        {isRejecting && (
          <Input
            ref={rejectionRef}
            autoFocus
            placeholder="Reason for rejection (optional)"
            maxLength={500}
            className="bg-background-secondary w-full"
          />
        )}
        <div className="flex justify-between items-center w-full">
          <div className="flex gap-2">
            {isRejecting ? (
              <Button variant="destructive" loading={isLoading} onClick={handleReject} size="sm">
                Reject
              </Button>
            ) : (
              <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" loading={isLoading}>
                    Approve
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl!">
                  <ApproveDialog
                    isLoading={isLoading}
                    action={action}
                    setIsLoading={setIsLoading}
                    setIsOpen={setIsOpen}
                  />
                </DialogContent>
              </Dialog>
            )}

            <Button
              onClick={() => setIsRejecting(!isRejecting)}
              loading={isLoading}
              variant="ghost"
              size="sm"
            >
              {isRejecting ? "Cancel" : "Reject"}
            </Button>
            {isRejecting
              ? null
              : (action.type === "post" || action.type === "reply" || action.type === "quote") && (
                  <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                    <DialogTrigger asChild>
                      <Button variant="ghost" size="icon-sm">
                        <SquarePenIcon />
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl!">
                      <EditPostDialog
                        defaultValue={
                          actionData.type === "post"
                            ? (actionData.content.text ?? "")
                            : actionData.type === "reply"
                              ? actionData.content
                              : actionData.type === "quote"
                                ? actionData.content
                                : ""
                        }
                        actionId={action.id}
                        setIsEditOpen={setIsEditOpen}
                      />
                    </DialogContent>
                  </Dialog>
                )}
          </div>
          <TooltipProvider>
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>
                <button className="inline-flex cursor-help select-none items-center justify-center rounded-full border border-muted-foreground/40 hover:border-muted-foreground/60 bg-background hover:bg-muted transition-all h-6 w-6 text-xs text-muted-foreground hover:text-foreground">
                  ?
                </button>
              </TooltipTrigger>
              <TooltipContent 
                side="left"
                className="bg-background/95 border-border text-muted-foreground backdrop-blur-sm"
              >
                <div className="space-y-2">
                  <p>Your agent intelligently created this action card based on current relevance.</p>
                  <p className="text-xs">
                    <span className="font-medium">Approve:</span> Reinforces this style
                    <br />
                    <span className="font-medium">Reject:</span> Teaches avoidance
                    <br />
                    <span className="font-medium">Edit:</span> Fine-tunes to your preference
                  </p>
                  <p className="text-xs italic">Tip: Use variations above to adjust style while keeping content.</p>
                </div>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </>
    )
  } else {
    return null
  }
}

const EditPostDialog = ({
  defaultValue,
  actionId,
  setIsEditOpen,
}: {
  defaultValue: string
  actionId: string
  setIsEditOpen: (isEditOpen: boolean) => void
}) => {
  const { setActions } = useAgentAnalytics()
  const [post, setPost] = useState(defaultValue)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleSave = async () => {
    if (post.trim().length === 0) {
      setError("Post cannot be empty")
      return
    }
    try {
      setIsLoading(true)
      const { error } = await updateActionContent(actionId, post, "post")
      if (error) {
        throw new Error(error)
      }
      setActions((prev) => {
        const newActions = [...prev]
        const index = newActions.findIndex((a) => a.id === actionId)
        newActions[index] = {
          ...newActions[index],
          data: {
            ...newActions[index].data,
            type: "post",
            client: "twitter",
            content: { type: "text", text: post },
          },
        }
        return newActions
      })
      setIsEditOpen(false)
    } catch (error) {
      console.error(error)
      toast({
        title: "Failed to update post",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit Post</DialogTitle>
      </DialogHeader>

      <TextareaWithLimit
        value={post}
        onChange={(e) => {
          setError(null)
          setPost(e.target.value)
        }}
        maxLength={500}
        className="bg-background-secondary min-h-52"
      />
      {error && <p className="text-destructive">{error}</p>}

      <DialogFooter className="mt-4">
        <DialogClose asChild>
          <Button variant="ghost">Cancel</Button>
        </DialogClose>
        <Button onClick={handleSave} loading={isLoading}>Save</Button>
      </DialogFooter>
    </>
  )
}

const formatTime = (date: Date) => {
  const pad = (n: number) => n.toString().padStart(2, "0")
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const ApproveDialog = ({
  isLoading,
  action,
  setIsLoading,
  setIsOpen,
}: {
  isLoading: boolean
  action: InferSelectModel<typeof actionsTable>
  setIsLoading: (isLoading: boolean) => void
  setIsOpen: (isOpen: boolean) => void
}) => {
  const [scheduleMode, setScheduleMode] = useState<"instant" | "auto" | "schedule">("auto")
  const { setActions } = useAgentAnalytics()

  const [postDate, setPostDate] = useState(() => {
    const now = new Date()
    now.setHours(now.getHours() + 2)
    return now
  })

  const handleApprove = async () => {
    // Optimistically update the UI immediately
    // For "instant" mode, set to "approved"; for "auto" and "schedule", set to "scheduled"
    const newStatus = scheduleMode === "instant" ? "approved" : "scheduled"
    // Only set postAt for manual schedule mode; auto mode will get the date from backend
    const newPostAt = scheduleMode === "schedule" ? postDate : null
    
    setActions((prev) => 
      prev.map((a) => 
        a.id === action.id 
          ? { 
              ...a, 
              status: newStatus as "approved" | "scheduled",
              postAt: newPostAt
            }
          : a
      )
    )
    
    setIsLoading(true)
    setIsOpen(false) // Close the dialog immediately for better UX
    
    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_APPROVE_URL(action.id), {
        method: "POST",
        body: JSON.stringify({
          time: scheduleMode === "schedule" ? postDate.toISOString() : scheduleMode,
        }),
      })
      if (!res.ok) {
        throw new Error("Failed to approve action")
      }
      
      // For scheduled actions, try to get the scheduled time from response
      if (scheduleMode !== "instant") {
        try {
          const data = await res.json()
          if (data && data.postAt) {
            // Update with the actual scheduled time from backend
            setActions((prev) => 
              prev.map((a) => 
                a.id === action.id 
                  ? { ...a, postAt: new Date(data.postAt) }
                  : a
              )
            )
          }
        } catch (e) {
          // Response might not be JSON or might not have postAt - that's okay
        }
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
        title: "Failed to approve action",
        description: "Check the agent's logs for more information",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleDateSelect = (selectedDate: Date) => {
    setPostDate((prev) => {
      const d = new Date(prev)
      d.setFullYear(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate())
      return d
    })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Approve Action</DialogTitle>
      </DialogHeader>
      <div className="grid grid-cols-3 gap-2">
        <div
          onClick={() => setScheduleMode("instant")}
          className={`${scheduleMode === "instant" ? "border-primary-border bg-primary/10" : "hover:bg-accent bg-background-secondary cursor-pointer"} flex flex-col gap-2 rounded-sm border p-3 transition-colors duration-100`}
        >
          <span className="medium flex items-center gap-2">
            <ZapIcon className="size-5" />
            Instant
          </span>
          <span className="text-muted-foreground text-sm">
            {action.type === "quote" && "Quote this post "}
            {action.type === "reply" && "Reply to this post "}
            {action.type === "post" && "Post this "}
            {action.type === "repost" && "Repost this "}
            {action.type === "like" && "Like this "}
            immediately
          </span>
        </div>
        <div
          onClick={() => setScheduleMode("auto")}
          className={`${scheduleMode === "auto" ? "border-primary-border bg-primary/10" : "hover:bg-accent bg-background-secondary cursor-pointer"} flex flex-col gap-2 rounded-sm border p-3 transition-colors duration-100`}
        >
          <span className="medium flex items-center gap-2">
            <BotIcon className="size-5" />
            AI Schedule
          </span>
          <span className="text-muted-foreground text-sm">
            Our AI will pick the best time to
            {action.type === "quote" && " quote this"}
            {action.type === "reply" && " reply to this"}
            {action.type === "post" && " post this"}
            {action.type === "repost" && " repost this"}
            {action.type === "like" && " like this"}
          </span>
        </div>
        <div
          onClick={() => setScheduleMode("schedule")}
          className={`${scheduleMode === "schedule" ? "border-primary-border bg-primary/10" : "hover:bg-accent bg-background-secondary cursor-pointer"} flex flex-col gap-2 rounded-sm border p-3 transition-colors duration-100`}
        >
          <span className="medium flex items-center gap-2">
            <CalendarIcon className="size-5" />
            Schedule
          </span>
          <span className="text-muted-foreground text-sm">
            Pick a time to
            {action.type === "quote" && " quote this"}
            {action.type === "reply" && " reply to this"}
            {action.type === "post" && " post this"}
            {action.type === "repost" && " repost this"}
            {action.type === "like" && " like this"}
          </span>
        </div>
      </div>
      {scheduleMode === "schedule" && (
        <div className="grid grid-cols-2 items-stretch gap-2 rounded-md border p-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                data-empty={!postDate}
                className="data-[empty=true]:text-muted-foreground bg-background-secondary h-full w-[280px] justify-start text-left font-normal"
              >
                <CalendarIcon />
                {postDate ? format(postDate, "PPP") : <span>Pick a date</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={new Date(postDate.getFullYear(), postDate.getMonth(), postDate.getDate())}
                onSelect={handleDateSelect}
                disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                required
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
            required
          />
        </div>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="ghost" disabled={isLoading}>
            Cancel
          </Button>
        </DialogClose>
        <Button onClick={handleApprove} loading={isLoading}>
          Approve
        </Button>
      </DialogFooter>
    </>
  )
}
