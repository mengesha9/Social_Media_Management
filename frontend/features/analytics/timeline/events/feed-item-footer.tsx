import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { ActionInfo } from "@/types/agent"
import { cn } from "@/utils/ui/utils"
import { format } from "date-fns"
import {
  AlertCircleIcon,
  CalendarIcon,
  HelpCircleIcon,
  EditIcon,
  SquarePenIcon,
} from "lucide-react"
import React, { ReactNode, useState } from "react"

export default function FeedItemFooter({
  actionId,
  action,
}: {
  actionId: string
  action: ActionInfo
}) {
  const [isPending, setIsPending] = useState<"approve" | "reject" | null>(null)
  const {
    handleApproveItem,
    handleRejectItem,
    handleUpdateActionContent,
    agentData,
  } = useAgentAnalytics()
  const { agentStatus } = useAgentStatus()

  const handleApprove = async (postAt: Date | "instant" | "auto") => {
    setIsPending("approve")
    await handleApproveItem(actionId, postAt)
    setIsPending(null)
  }

  const handleReject = async (reason: string) => {
    setIsPending("reject")
    await handleRejectItem(actionId, reason || "")
    setIsPending(null)
  }

  if (!agentStatus.find((status) => status === agentData.id)) {
    return (
      <div className="mt-1 flex gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button variant="primary" size="sm" disabled>
                Approve
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>
              This agent is not running. Please start the agent to approve
              actions.
            </p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button variant="outline" size="sm" disabled>
                Reject
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>
              This agent is not running. Please start the agent to reject
              actions.
            </p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button variant="ghost" size="icon" disabled>
                <SquarePenIcon />
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>
              This agent is not running. Please start the agent to edit actions.
            </p>
          </TooltipContent>
        </Tooltip>
      </div>
    )
  }

  return (
    <div className="mt-1 flex gap-2">
      <AcceptDialog onAccept={handleApprove}>
        <Button variant="primary" size="sm" loading={isPending !== null}>
          Approve
        </Button>
      </AcceptDialog>
      <RejectDialog onReject={handleReject}>
        <Button variant="outline" size="sm" loading={isPending !== null}>
          Reject
        </Button>
      </RejectDialog>
      {(action.type === "post" ||
        action.type === "reply" ||
        action.type === "quote") && (
        <>
          {agentStatus.find((status) => status === agentData.id) ? (
            <EditContentDialog
              action={action}
              onEdit={handleUpdateActionContent}
            >
              <Button variant="ghost" size="sm" loading={isPending !== null}>
                <EditIcon className="h-4 w-4" />
                Edit
              </Button>
            </EditContentDialog>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button variant="ghost" size="sm" disabled>
                    <EditIcon className="h-4 w-4" />
                    Edit
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  This agent is not running. Please start the agent to edit
                  actions.
                </p>
              </TooltipContent>
            </Tooltip>
          )}
        </>
      )}
    </div>
  )
}

interface AcceptDialogProps {
  children: ReactNode
  onAccept: (postAt: Date | "instant" | "auto") => void
}

const AcceptDialog = ({ onAccept, children }: AcceptDialogProps) => {
  const [postAt, setPostAt] = useState<
    "instant" | "auto" | "schedule" | undefined
  >(undefined)
  const [scheduleDate, setScheduleDate] = useState<Date>(new Date())
  const [scheduleTime, setScheduleTime] = useState<string>(
    format(new Date(Date.now() + 2 * 60 * 60 * 1000), "HH:mm")
  )
  const [error, setError] = useState<string | null>(null)

  const handleAccept = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!postAt) {
      setError("Please select an option")
      e.preventDefault()
      return
    }
    if (postAt === "schedule") {
      if (!scheduleDate || !scheduleTime) {
        setError("Please select a date and time")
        e.preventDefault()
        return
      }
      const scheduledTime = new Date(
        `${format(scheduleDate, "yyyy-MM-dd")}T${scheduleTime}`
      )
      const fiveMinutesFromNow = new Date(Date.now() + 1 * 60 * 1000)
      if (scheduledTime < fiveMinutesFromNow) {
        setError("Please select a time at least 1 minutes in the future")
        e.preventDefault()
        return
      }
      // Send as ISO string to ensure consistent parsing
      onAccept(scheduledTime)
      setError(null)
    } else {
      onAccept(postAt!)
    }

    // onAccept(postAt === "schedule" ? scheduleDate! : postAt!)
  }

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Approve Action</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          This action will be approved and posted to your account. Please
          specify when you would like the action to be posted.
        </DialogDescription>
        <div className="flex flex-col gap-8 rounded-md border p-4">
          <RadioGroup
            onValueChange={(value) =>
              setPostAt(value as "instant" | "auto" | "schedule")
            }
          >
            <label
              className={`flex w-fit items-center gap-2 ${postAt === "instant" ? "cursor-default" : "cursor-pointer"}`}
            >
              <RadioGroupItem value="instant" />
              <span className="text-sm font-medium">Post now</span>
            </label>
            {/* <label
              className={`flex w-fit items-center gap-2 ${postAt === "auto" ? "cursor-default" : "cursor-pointer"}`}
            >
              <RadioGroupItem value="auto" />
              <span className="flex items-center gap-1 text-sm font-medium">
                Post later
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircleIcon className="text-muted-foreground/80 hover:text-foreground size-3.5 transition-colors duration-100" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>
                      Our algorithm will automatically post the action to your
                      account at the best time.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </span>
            </label> */}
            <label
              className={`flex w-fit items-center gap-2 ${postAt === "schedule" ? "cursor-default" : "cursor-pointer"}`}
            >
              <RadioGroupItem value="schedule" />
              <span className="text-sm font-medium">Schedule</span>
            </label>
          </RadioGroup>
          {postAt === "schedule" && (
            <div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-2">
                  <p className="text-sm font-medium">Date</p>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "justify-start text-left font-normal",
                          !scheduleDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {scheduleDate ? (
                          format(scheduleDate, "PPP")
                        ) : (
                          <span>Pick a date</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={scheduleDate}
                        onSelect={(date) => setScheduleDate(date || new Date())}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </label>
                <label className="flex flex-col gap-2">
                  <p className="text-sm font-medium">Time</p>
                  <Input
                    className="h-9 shadow"
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                  />
                </label>
              </div>
              {error && (
                <p className="border-destructive-border text-destructive bg-destructive-background mt-2 flex items-center gap-2 rounded-md border p-2 text-sm">
                  <AlertCircleIcon className="size-4" />
                  {error}
                </p>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" type="button" size="sm">
              Cancel
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              disabled={
                !postAt ||
                (postAt === "schedule" && (!scheduleDate || !scheduleTime))
              }
              type="submit"
              onClick={handleAccept}
              size="sm"
            >
              Approve
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface EditContentDialogProps {
  children: ReactNode
  action: ActionInfo
  onEdit: (
    actionId: string,
    content: string,
    actionType: "post" | "reply" | "quote"
  ) => Promise<void>
}

const EditContentDialog = ({
  onEdit,
  action,
  children,
}: EditContentDialogProps) => {
  const [content, setContent] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  // Initialize content based on action type
  React.useEffect(() => {
    switch (action.type) {
      case "post":
        setContent(action.data.postContent || "")
        break
      case "reply":
        setContent(action.data.replyContent || "")
        break
      case "quote":
        setContent(action.data.quoteContent || "")
        break
      default:
        setContent("")
    }
  }, [action])

  const handleSubmit = async () => {
    if (!content.trim()) return

    setIsLoading(true)
    try {
      await onEdit(
        action.id,
        content.trim(),
        action.type as "post" | "reply" | "quote"
      )
    } finally {
      setIsLoading(false)
    }
  }

  const getDialogTitle = () => {
    switch (action.type) {
      case "post":
        return "Edit Post"
      case "reply":
        return "Edit Reply"
      case "quote":
        return "Edit Quote"
      default:
        return "Edit Content"
    }
  }

  const getPlaceholder = () => {
    switch (action.type) {
      case "post":
        return "Enter your post content..."
      case "reply":
        return "Enter your reply..."
      case "quote":
        return "Enter your quote..."
      default:
        return "Enter content..."
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{getDialogTitle()}</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          Edit the content of this {action.type}. Changes will be saved
          immediately.
        </DialogDescription>
        <div className="flex flex-col gap-2">
          <Textarea
            placeholder={getPlaceholder()}
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={280}
          />
          <p
            className={`${
              content.length === 280
                ? "text-destructive"
                : "text-muted-foreground"
            } text-xs transition-colors duration-100`}
          >
            {content.length} / 280
          </p>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" type="button" size="sm">
              Cancel
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              disabled={!content.trim() || isLoading}
              type="submit"
              onClick={handleSubmit}
              size="sm"
              loading={isLoading}
            >
              Save Changes
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface RejectDialogProps {
  children: ReactNode
  onReject: (reason: string) => void
}

const RejectDialog = ({ onReject, children }: RejectDialogProps) => {
  const [reason, setReason] = useState("")

  const handleSubmit = () => {
    onReject(reason)
  }

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject Action</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          This action will be rejected. You can optionally provide a reason for
          rejecting the action. We will use this feedback to tune your agent and
          optimize future responses.
        </DialogDescription>
        <div className="flex flex-col gap-2">
          <div className="flex flex-col items-end gap-0.5">
            <Textarea
              placeholder="Enter a reason for rejecting the action (optional)"
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={1000}
            />
            <p
              className={`${
                reason.length === 1000
                  ? "text-destructive"
                  : "text-muted-foreground"
              } text-xs transition-colors duration-100`}
            >
              {reason.length} / 1000
            </p>
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" type="button" size="sm">
              Cancel
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              variant="destructive"
              type="submit"
              onClick={handleSubmit}
              size="sm"
            >
              Reject
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
