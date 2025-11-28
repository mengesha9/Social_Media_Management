import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { AGENT_ACTION_CANCEL_URL } from "@/constants/api"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import { actionsTable, InferSelectModel } from "@squib/db"
import { format, formatDistanceToNow } from "date-fns"
import { ClockIcon, Loader2Icon, XCircle, AlertCircle, RefreshCw } from "lucide-react"
import { useEffect, useState, useMemo } from "react"
import { useTimezone, formatInTimezone } from "@/hooks/useTimezone"

export function FeedItemRejected({ rejectionReason }: { rejectionReason: string | null }) {
  return (
    <div className="border-warning-border/30 bg-warning-background/50 rounded-md border p-3">
      <div className="flex items-center gap-2">
        <XCircle className="text-warning/80 h-4 w-4" />
        <p className="text-warning/80 text-xs">
          {rejectionReason ? (
            <>
              <span className="font-medium">Rejection Reason:</span> {rejectionReason}
            </>
          ) : (
            <span className="font-medium">Rejected</span>
          )}
        </p>
      </div>
    </div>
  )
}

export function FeedItemScheduled({ action }: { action: InferSelectModel<typeof actionsTable> }) {
  const { setActions, user } = useAgentAnalytics()
  const [isLoading, setIsLoading] = useState(false)

  const timezone = useTimezone(user?.metadata?.timezone)

  const formattedDate = useMemo(() => {
    if (!action.postAt || !(action.postAt instanceof Date) || isNaN(action.postAt.getTime())) {
      return null
    }

    return formatInTimezone(action.postAt, timezone)
  }, [action.postAt, timezone])

  const handleCancel = async () => {
    setActions((prev) => 
      prev.map((a) => 
        a.id === action.id 
          ? { ...a, status: "pending" as const, postAt: null }
          : a
      )
    )
    
    setIsLoading(true)
    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_CANCEL_URL(action.id), {
        method: "POST",
      })
      if (!res.ok) {
        // Revert on error
        setActions((prev) => 
          prev.map((a) => 
            a.id === action.id 
              ? { ...a, status: "scheduled" as const, postAt: action.postAt }
              : a
          )
        )
        toast({
          title: "Error",
          description: "Failed to cancel pending action",
          variant: "destructive",
        })
        return
      }
      toast({
        title: "Success",
        description: "Pending action cancelled",
      })
    } catch (error) {
      // Revert on error
      setActions((prev) => 
        prev.map((a) => 
          a.id === action.id 
            ? { ...a, status: "scheduled" as const, postAt: action.postAt }
            : a
        )
      )
      toast({
        title: "Error",
        description: "Failed to cancel pending action",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="border-primary/30 bg-primary/10 rounded-md border p-3">
      <div className="flex items-center gap-2">
        <ClockIcon className="text-primary h-4 w-4 flex-shrink-0" />

        <p className="text-primary flex-grow text-xs" suppressHydrationWarning>
          <span className="font-medium">Scheduled for:</span>{" "}
          {formattedDate || "Loading..."}
        </p>
        <Button
          variant="destructive-outline"
          className="w-fit flex-shrink-0"
          size="sm"
          onClick={handleCancel}
          loading={isLoading}
        >
          <XCircle className="h-4 w-4" />
          Cancel
        </Button>
      </div>
    </div>
  )
}

const getActionMessage = (action: InferSelectModel<typeof actionsTable>) => {
  const actionMessage = {
    post: {
      pending: "wants to post",
      flagged: "post needs review",
      rejected: "post was rejected",
      approved: "posted",
      scheduled: "is scheduled to post",
    },
    reply: {
      pending: "wants to reply",
      flagged: "reply needs review",
      rejected: "reply was rejected",
      approved: "replied",
      scheduled: "is scheduled to reply",
    },
    like: {
      pending: "wants to like",
      flagged: "like needs review",
      rejected: "like was rejected",
      approved: "liked",
      scheduled: "is scheduled to like",
    },
    repost: {
      pending: "wants to repost",
      flagged: "repost needs review",
      rejected: "repost was rejected",
      approved: "reposted",
      scheduled: "is scheduled to repost",
    },
    quote: {
      pending: "wants to quote",
      flagged: "quote needs review",
      rejected: "quote was rejected",
      approved: "quoted",
      scheduled: "is scheduled to quote",
    },
    comment: {
      pending: "wants to comment",
      flagged: "comment needs review",
      rejected: "comment was rejected",
      approved: "commented",
      scheduled: "is scheduled to comment",
    },
    upvote: {
      pending: "wants to upvote",
      flagged: "upvote needs review",
      rejected: "upvote was rejected",
      approved: "upvoted",
      scheduled: "is scheduled to upvote",
    },
    downvote: {
      pending: "wants to downvote",
      flagged: "downvote needs review",
      rejected: "downvote was rejected",
      approved: "downvoted",
      scheduled: "is scheduled to downvote",
    },
  }
  return actionMessage[action.type][
    action.status as keyof (typeof actionMessage)[typeof action.type]
  ]
}

export const FeedItemHeader = ({
  agentName,
  action,
}: {
  agentName: string
  action: InferSelectModel<typeof actionsTable>
}) => {
  const getValidDate = (dateValue: string | Date | null | undefined): Date | null => {
    if (!dateValue) return null
    const date = dateValue instanceof Date ? dateValue : new Date(dateValue)
    return isNaN(date.getTime()) ? null : date
  }

  const [createdAt, setCreatedAt] = useState<Date | null>(getValidDate(action.createdAt))

  useEffect(() => {
    const interval = setInterval(() => {
      setCreatedAt(getValidDate(action.createdAt))
    }, 30000)
    return () => clearInterval(interval)
  }, [action.createdAt])

  // Validate date - if invalid, use current date as fallback
  const validDate = createdAt && !isNaN(new Date(createdAt).getTime()) 
    ? new Date(createdAt) 
    : new Date()

  // Check if action is scheduled (has postAt) to show scheduling indicator
  // This helps differentiate between:
  // - Agent-generated pending (postAt=null) - not scheduled
  // - Auto-scheduled pending (postAt=set) - scheduled, awaiting approval
  // - Manually scheduled (status="scheduled", postAt=set) - scheduled and approved
  const isScheduled = Boolean(action.postAt)
  const formattedDistance = createdAt
    ? formatDistanceToNow(createdAt, { addSuffix: true }).replace("about ", "")
    : "just now"

  const formattedTime = createdAt
    ? format(createdAt, "h:mm a").toLowerCase()
    : ""

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-1 text-xs">
        <div className="group/time relative">
          <p
            className="text-muted-foreground pointer-events-none transition-opacity delay-100 duration-200 select-none group-hover/time:opacity-0 group-hover/time:delay-0"
            suppressHydrationWarning
          >
            {formatDistanceToNow(validDate, { addSuffix: true }).replace("about ", "")}
          </p>
          <span className="text-muted-foreground absolute bottom-0 left-0 opacity-0 transition-opacity duration-200 group-hover/time:opacity-100 group-hover/time:delay-100">
            {format(validDate, "h:mm a").toLowerCase()}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-1 text-sm">
        <p className="font-medium">{`${agentName}${action.status === "rejected" ? "'s" : ""}`}</p>
        <span className="text-muted-foreground">{getActionMessage(action)}</span>
        {/* Show scheduled indicator for pending actions with postAt (auto-scheduled) */}
        {action.status === "pending" && isScheduled && (
          <Badge variant="outline" className="ml-1 text-xs">
            Scheduled
          </Badge>
        )}
      </div>
    </div>
  )
}
