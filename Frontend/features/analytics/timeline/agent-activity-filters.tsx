import { Button, buttonVariants } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { cn } from "@/utils/ui/utils"
import { format } from "date-fns"
import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  FilterXIcon,
  HeartIcon,
  RepeatIcon,
  ReplyIcon,
  SendIcon,
  XIcon,
} from "lucide-react"
import React from "react"

export default function AgentActivityFilters() {
  const { handleFiltersChange } = useAgentAnalytics()
  const handleClearFilters = () => {
    handleFiltersChange({
      actionType: ["like", "reply", "post", "repost"],
      approvedStates: ["approved", "rejected", "pending"],
      dateRange: {
        from: undefined,
        to: undefined,
      },
    })
  }
  return (
    <div className="flex flex-col gap-4 rounded-lg border p-4">
      <OperationTypeFilter />
      <OperationApprovedFilter />
      <OperationDateFilter />
      <Button className="mt-4" variant="outline" onClick={handleClearFilters}>
        <FilterXIcon className="h-4 w-4" />
        Clear filters
      </Button>
    </div>
  )
}

function OperationDateFilter() {
  const { filters, handleFiltersChange, earliestActionDate, latestActionDate } =
    useAgentAnalytics()
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium">Filter by date range</p>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id="date"
            variant={"outline"}
            className={cn(
              "justify-start text-left font-normal",
              !filters.dateRange.from && "text-muted-foreground"
            )}
          >
            <CalendarIcon />
            {filters.dateRange.from ? (
              filters.dateRange.to ? (
                <>
                  {format(filters.dateRange.from, "LLL dd, y")} -{" "}
                  {format(filters.dateRange.to, "LLL dd, y")}
                </>
              ) : (
                format(filters.dateRange.from, "LLL dd, y")
              )
            ) : (
              <span>Pick a date</span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            initialFocus
            mode="range"
            disabled={
              earliestActionDate && latestActionDate
                ? {
                    before: earliestActionDate,
                    after: latestActionDate,
                  }
                : false
            }
            defaultMonth={filters.dateRange.from}
            selected={filters.dateRange}
            onSelect={(range) =>
              handleFiltersChange({
                ...filters,
                dateRange: {
                  from: range?.from,
                  to: range?.to,
                },
              })
            }
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}

function OperationApprovedFilter() {
  const { filters, handleFiltersChange } = useAgentAnalytics()
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium">Filter by approval status</p>
      <div className="flex flex-wrap gap-2">
        <ActionTypeOption
          checked={filters.approvedStates.includes("approved")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                approvedStates: [...filters.approvedStates, "approved"],
              })
            } else {
              handleFiltersChange({
                ...filters,
                approvedStates: filters.approvedStates.filter(
                  (state) => state !== "approved"
                ),
              })
            }
          }}
        >
          <CheckIcon /> Approved
        </ActionTypeOption>
        <ActionTypeOption
          checked={filters.approvedStates.includes("rejected")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                approvedStates: [...filters.approvedStates, "rejected"],
              })
            } else {
              handleFiltersChange({
                ...filters,
                approvedStates: filters.approvedStates.filter(
                  (state) => state !== "rejected"
                ),
              })
            }
          }}
        >
          <XIcon /> Rejected
        </ActionTypeOption>
        <ActionTypeOption
          checked={filters.approvedStates.includes("pending")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                approvedStates: [...filters.approvedStates, "pending"],
              })
            } else {
              handleFiltersChange({
                ...filters,
                approvedStates: filters.approvedStates.filter(
                  (state) => state !== "pending"
                ),
              })
            }
          }}
        >
          <ClockIcon /> Pending
        </ActionTypeOption>
      </div>
    </div>
  )
}

function OperationTypeFilter() {
  const { filters, handleFiltersChange } = useAgentAnalytics()
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium">Filter by action type</p>
      <div className="flex flex-wrap gap-2">
        <ActionTypeOption
          checked={filters.actionType.includes("like")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                actionType: [...filters.actionType, "like"],
              })
            } else {
              handleFiltersChange({
                ...filters,
                actionType: filters.actionType.filter(
                  (action) => action !== "like"
                ),
              })
            }
          }}
        >
          <HeartIcon /> Likes
        </ActionTypeOption>
        <ActionTypeOption
          checked={filters.actionType.includes("reply")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                actionType: [...filters.actionType, "reply"],
              })
            } else {
              handleFiltersChange({
                ...filters,
                actionType: filters.actionType.filter(
                  (action) => action !== "reply"
                ),
              })
            }
          }}
        >
          <ReplyIcon /> Replies
        </ActionTypeOption>
        <ActionTypeOption
          checked={filters.actionType.includes("post")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                actionType: [...filters.actionType, "post"],
              })
            } else {
              handleFiltersChange({
                ...filters,
                actionType: filters.actionType.filter(
                  (action) => action !== "post"
                ),
              })
            }
          }}
        >
          <SendIcon /> Posts
        </ActionTypeOption>
        <ActionTypeOption
          checked={filters.actionType.includes("repost")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                actionType: [...filters.actionType, "repost"],
              })
            } else {
              handleFiltersChange({
                ...filters,
                actionType: filters.actionType.filter(
                  (action) => action !== "repost"
                ),
              })
            }
          }}
        >
          <RepeatIcon /> Reposts
        </ActionTypeOption>
      </div>
    </div>
  )
}

export const ActionTypeOption = ({
  children,
  checked,
  onChange,
}: {
  children: React.ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
}) => {
  return (
    <label
      className={`cursor-pointer ${buttonVariants({ variant: checked ? "primary" : "outline" })}`}
    >
      <Checkbox
        className="sr-only"
        checked={checked}
        onCheckedChange={onChange}
      />
      {children}
    </label>
  )
}
