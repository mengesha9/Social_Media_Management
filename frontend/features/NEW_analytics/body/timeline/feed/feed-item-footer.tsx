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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { AGENT_ACTION_APPROVE_URL } from "@/constants/api"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { rejectAgentAction } from "@/mutations/agent/rejectAgentAction"
import { toast } from "@/utils/toast"
import { actionsTable, InferSelectModel } from "@squib/db"
import { format } from "date-fns"
import { BoltIcon, BotIcon, CalendarIcon, ZapIcon } from "lucide-react"
import React, { useRef, useState } from "react"

export default function FeedItemFooter({
  action,
}: {
  action: InferSelectModel<typeof actionsTable>
}) {
  const { setActions } = useAgentAnalytics()
  const [isLoading, setIsLoading] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)
  const rejectionRef = useRef<HTMLInputElement>(null)

  const handleReject = async () => {
    setIsLoading(true)
    try {
      const { error } = await rejectAgentAction(
        action.id,
        rejectionRef.current?.value || undefined
      )
      if (error) {
        throw new Error(error)
      }
      setActions((prev) => {
        const newActions = [...prev]
        const index = newActions.findIndex((a) => a.id === action.id)
        newActions[index] = {
          ...action,
          status: "rejected",
          rejectionReason: rejectionRef.current?.value || null,
        }
        return newActions
      })
    } catch (error) {
      console.error(error)
      toast({
        title: "Failed to reject action",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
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
        <div className="flex gap-2">
          {isRejecting ? (
            <Button
              variant="destructive"
              loading={isLoading}
              onClick={handleReject}
            >
              Reject
            </Button>
          ) : (
            <Dialog open={isOpen} onOpenChange={setIsOpen}>
              <DialogTrigger asChild>
                <Button loading={isLoading}>Approve</Button>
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
          >
            {isRejecting ? "Cancel" : "Reject"}
          </Button>
        </div>
      </>
    )
  } else {
    return null
  }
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
  const [scheduleMode, setScheduleMode] = useState<
    "instant" | "auto" | "schedule"
  >("auto")
  const [error, setError] = useState<string | null>(null)

  const [postDate, setPostDate] = useState(() => {
    const now = new Date()
    now.setHours(now.getHours() + 2)
    return now
  })

  const handleApprove = async () => {
    setIsLoading(true)
    try {
      if (scheduleMode === "schedule" && !postDate) {
        setError("Please select a date")
        return
      }
      if (
        scheduleMode === "schedule" &&
        postDate < new Date(Date.now() + 5 * 60 * 1000)
      ) {
        setError("Please select a date at least 5 minutes from now")
        return
      }
      setError(null)

      const res = await fetchWithAuthClient(
        AGENT_ACTION_APPROVE_URL(action.id),
        {
          method: "POST",
          body: JSON.stringify({
            time: scheduleMode === "schedule" ? postDate : scheduleMode,
          }),
        }
      )
      if (!res.ok) {
        throw new Error("Failed to approve action")
      }

      setIsLoading(false)
      setIsOpen(false)
    } catch (error) {
      console.error(error)
      toast({
        title: "Failed to approve action",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleDateSelect = (selectedDate: Date) => {
    setPostDate((prev) => {
      const d = new Date(prev)
      d.setFullYear(
        selectedDate.getFullYear(),
        selectedDate.getMonth(),
        selectedDate.getDate()
      )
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
                selected={
                  new Date(
                    postDate.getFullYear(),
                    postDate.getMonth(),
                    postDate.getDate()
                  )
                }
                onSelect={handleDateSelect}
                disabled={(date) =>
                  date < new Date(new Date().setHours(0, 0, 0, 0))
                }
                required
              />
            </PopoverContent>
          </Popover>
          <Input
            type="time"
            value={formatTime(postDate)}
            onChange={(e) => {
              const [h, m] = e.target.value
                .split(":")
                .map((x) => parseInt(x, 10))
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
      {error && <p className="text-destructive">{error}</p>}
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
