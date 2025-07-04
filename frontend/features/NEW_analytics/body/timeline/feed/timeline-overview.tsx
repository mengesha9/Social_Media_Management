"use client"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { updateUserPreferences } from "@/mutations/user/updateUserPreferences"
import { toast } from "@/utils/toast"
import { AnalyticsCardViewOptions } from "@squib/db"
import {
  CircleDashedIcon,
  CircleIcon,
  PercentIcon,
  RectangleEllipsisIcon,
  SquareCheckIcon,
  WrenchIcon,
} from "lucide-react"
import { useRef } from "react"

const ActionOverview = () => {
  const { user, isLoading, actionData } = useAgentAnalytics()
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const handleChangeCardView = async (value: AnalyticsCardViewOptions[]) => {
    // Clear existing timeout
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current)
    }

    // Set new timeout
    debounceTimeoutRef.current = setTimeout(async () => {
      try {
        const { error } = await updateUserPreferences(user.id, {
          analyticsCardView: value,
        })
        if (error) {
          throw new Error(error)
        }
        toast({
          title: "Success",
          description: "Card view updated",
        })
      } catch (error) {
        console.error(error)
        toast({
          title: "Error",
          description: "Failed to update card view",
          variant: "destructive",
        })
      }
    }, 2000)
  }

  return (
    <div className="relative overflow-hidden pb-4">
      <div className="pointer-events-none px-4 opacity-0 select-none">
        <TotalActions count={0} isLoading={false} />
      </div>
      <div className="better-scroll absolute top-0 left-0 flex w-full items-stretch gap-2 overflow-x-auto px-2 pb-2 xl:px-4 2xl:gap-4">
        {user.preferences.analyticsCardView.includes("total_count") && (
          <TotalActions count={actionData.totalCount} isLoading={isLoading} />
        )}
        {user.preferences.analyticsCardView.includes("count_with_filters") && (
          <ActionsWithFilters
            count={actionData.countWithFilters}
            isLoading={isLoading}
          />
        )}
        {user.preferences.analyticsCardView.includes("approval_count") && (
          <ApprovalCount
            count={actionData.approvalCount}
            isLoading={isLoading}
          />
        )}
        {user.preferences.analyticsCardView.includes("approval_rate") && (
          <ApprovalRate count={actionData.approvalRate} isLoading={isLoading} />
        )}
        {user.preferences.analyticsCardView.includes("pending_count") && (
          <PendingCount count={actionData.pendingCount} isLoading={isLoading} />
        )}
        <Popover>
          <PopoverTrigger asChild>
            <div className="data-[state=open]:text-foreground data-[state=open]:bg-muted bg-background-secondary text-muted-foreground hover:text-foreground hover:bg-muted flex cursor-pointer flex-col items-center gap-4 rounded-md border border-dashed p-3 transition-colors duration-75">
              <WrenchIcon className="size-4" />
              <p className="text-sm font-medium">Add/Remove</p>
            </div>
          </PopoverTrigger>
          <PopoverContent className="w-fit">
            <AddRemoveCards handleChangeCardView={handleChangeCardView} />
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}
export default ActionOverview

const ActionsWithFilters = ({
  count,
  isLoading,
}: {
  count?: number
  isLoading: boolean
}) => {
  return (
    <div className="bg-background-secondary flex flex-shrink-0 flex-col gap-2 rounded-md border px-4 py-3">
      <h3 className="text-muted-foreground flex items-center gap-1 text-sm font-semibold">
        <CircleDashedIcon className="size-4" /> Actions with filters
      </h3>
      {isLoading ? (
        <Skeleton className="h-9 w-16" />
      ) : (
        <p className="text-3xl font-medium">{count}</p>
      )}
    </div>
  )
}

const TotalActions = ({
  count,
  isLoading,
}: {
  count?: number
  isLoading: boolean
}) => {
  return (
    <div className="bg-background-secondary flex flex-shrink-0 flex-col gap-2 rounded-md border px-4 py-3">
      <h3 className="text-muted-foreground flex items-center gap-1 text-sm font-semibold">
        <CircleIcon className="size-4" /> Total actions
      </h3>
      {isLoading ? (
        <Skeleton className="h-9 w-16" />
      ) : (
        <p className="text-3xl font-medium">{count}</p>
      )}
    </div>
  )
}

const ApprovalCount = ({
  count,
  isLoading,
}: {
  count?: number
  isLoading: boolean
}) => {
  return (
    <div className="bg-background-secondary flex flex-shrink-0 flex-col gap-2 rounded-md border px-4 py-3">
      <h3 className="text-muted-foreground flex items-center gap-1 text-sm font-semibold">
        <SquareCheckIcon className="size-4" /> Approved actions
      </h3>
      {isLoading ? (
        <Skeleton className="h-9 w-16" />
      ) : (
        <p className="text-3xl font-medium">{count}</p>
      )}
    </div>
  )
}

const ApprovalRate = ({
  count,
  isLoading,
}: {
  count?: number
  isLoading: boolean
}) => {
  return (
    <div className="bg-background-secondary flex flex-shrink-0 flex-col gap-2 rounded-md border px-4 py-3">
      <h3 className="text-muted-foreground flex items-center gap-1 text-sm font-semibold">
        <PercentIcon className="size-4" /> Approval rate
      </h3>
      {isLoading ? (
        <Skeleton className="h-9 w-16" />
      ) : (
        <p className="text-3xl font-medium">
          {count ? (count * 100).toFixed(1) : "0.0"}%
        </p>
      )}
    </div>
  )
}

const PendingCount = ({
  count,
  isLoading,
}: {
  count?: number
  isLoading: boolean
}) => {
  return (
    <div className="bg-background-secondary flex flex-shrink-0 flex-col gap-2 rounded-md border px-4 py-3">
      <h3 className="text-muted-foreground flex items-center gap-1 text-sm font-semibold">
        <RectangleEllipsisIcon className="size-4" /> Pending actions
      </h3>
      {isLoading ? (
        <Skeleton className="h-9 w-16" />
      ) : (
        <p className="text-3xl font-medium">{count}</p>
      )}
    </div>
  )
}

const cardOptions: { label: string; value: AnalyticsCardViewOptions }[] = [
  { label: "Total Actions", value: "total_count" },
  { label: "Actions with filters", value: "count_with_filters" },
  { label: "Approval Count", value: "approval_count" },
  { label: "Approval Rate", value: "approval_rate" },
  { label: "Pending Count", value: "pending_count" },
]

const AddRemoveCards = ({
  handleChangeCardView,
}: {
  handleChangeCardView: (value: AnalyticsCardViewOptions[]) => void
}) => {
  const { user, setUser } = useAgentAnalytics()

  const handleChange = (value: AnalyticsCardViewOptions) => {
    let userPrefsCopy = [...user.preferences.analyticsCardView]
    if (userPrefsCopy.includes(value)) {
      userPrefsCopy = userPrefsCopy.filter(
        (v: AnalyticsCardViewOptions) => v !== value
      )
    } else {
      userPrefsCopy.push(value)
    }
    handleChangeCardView(userPrefsCopy)
    setUser({
      ...user,
      preferences: { ...user.preferences, analyticsCardView: userPrefsCopy },
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2">
        {cardOptions.map((option) => (
          <div
            onClick={() => handleChange(option.value)}
            key={option.value}
            className={`flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1 transition-colors duration-75 ${
              user.preferences.analyticsCardView.includes(option.value)
                ? "bg-muted"
                : "hover:bg-muted"
            }`}
          >
            <div className="rounded border p-0.5">
              <div
                className={`bg-primary size-3 rounded-xs transition-all duration-100 ${
                  user.preferences.analyticsCardView.includes(option.value)
                    ? "scale-100"
                    : "scale-0"
                }`}
              />
            </div>
            <p
              className={`text-sm font-medium transition-colors duration-75 ${
                user.preferences.analyticsCardView.includes(option.value)
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {option.label}
            </p>
          </div>
        ))}
      </div>
      <Button>Save</Button>
    </div>
  )
}
