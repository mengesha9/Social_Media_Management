import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { ActionApprovalStates } from "@/types/agent"
import { cn } from "@/utils/ui/utils"
import { format } from "date-fns"
import { CalendarIcon, FilterXIcon } from "lucide-react"
import AgentActivitySort from "./agent-activity-sort"

export default function AgentActivityFilters() {
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3.5 xl:gap-4 xl:p-4">
      <h2 className="text-md font-semibold">Filter by status</h2>
      <div className="rounded-md border">
        <StatusFilters />
      </div>
      <h2 className="text-md font-semibold">Filter by date</h2>
      <div className="rounded-md border p-3 xl:p-4">
        <DateFilters />
      </div>
      <h2 className="text-md font-semibold">Sort</h2>
      <div className="rounded-md border p-3 xl:p-4">
        <AgentActivitySort />
      </div>
      <ResetFilters />
    </div>
  )
}

const statusFilterOptions = [
  "approved",
  "rejected",
  "pending",
  "scheduled",
] satisfies ActionApprovalStates[]

const StatusFilters = () => {
  const { filters, handleFiltersChange } = useAgentAnalytics()
  return (
    <div className="flex flex-col gap-1 py-2 xl:gap-2 xl:py-3">
      {statusFilterOptions.map((status) => (
        <label
          key={status}
          className="flex w-fit cursor-pointer items-center gap-4 px-4 py-1"
        >
          <Switch
            checked={filters.status.includes(status)}
            onCheckedChange={(e) =>
              e
                ? handleFiltersChange({
                    ...filters,
                    status: [...filters.status, status],
                  })
                : handleFiltersChange({
                    ...filters,
                    status: filters.status.filter((s) => s !== status),
                  })
            }
          />
          <p className={`text-sm font-medium`}>
            {status.charAt(0).toUpperCase() + status.slice(1)}
          </p>
        </label>
      ))}
    </div>
  )
}

const DateFilters = () => {
  const { filters, handleFiltersChange } = useAgentAnalytics()
  return (
    <div className="grid grid-cols-1 gap-2 xl:grid-cols-2">
      <div className="flex flex-col">
        <p className="text-sm font-medium">From</p>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant={"outline"}
              className={cn(
                "justify-start text-left font-normal",
                !filters.startDate && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {filters.startDate ? (
                format(filters.startDate, "PPP")
              ) : (
                <span>Pick a date</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <Calendar
              mode="single"
              selected={filters.startDate}
              modifiers={{
                ...(filters.endDate ? { endDate: filters.endDate } : {}),
                ...(filters.startDate && filters.endDate
                  ? {
                      inBetween: (date) =>
                        date > filters.startDate! && date < filters.endDate!,
                      startDate: filters.startDate,
                    }
                  : {}),
              }}
              modifiersStyles={{
                endDate: {
                  backgroundColor:
                    "color-mix(in srgb, var(--primary) 40%, transparent)",
                  color: "var(--foreground)",
                  borderTopLeftRadius: filters.startDate ? "0px" : undefined,
                  borderBottomLeftRadius: filters.startDate ? "0px" : undefined,
                },
                startDate: {
                  borderTopRightRadius: "0px",
                  borderBottomRightRadius: "0px",
                },
                inBetween: {
                  borderRadius: "0px",
                  backgroundColor:
                    "color-mix(in srgb, var(--primary) 20%, transparent)",
                  color: "var(--foreground)",
                },
              }}
              onSelect={(date) => {
                if (date) {
                  // If endDate exists and is before the new startDate, clear it
                  if (filters.endDate && date > filters.endDate) {
                    handleFiltersChange({
                      ...filters,
                      startDate: date,
                      endDate: undefined,
                    })
                  } else {
                    handleFiltersChange({
                      ...filters,
                      startDate: date,
                    })
                  }
                }
              }}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </div>
      <div className="flex flex-col">
        <p className="text-sm font-medium">Up to</p>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant={"outline"}
              className={cn(
                "justify-start text-left font-normal",
                !filters.endDate && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {filters.endDate ? (
                format(filters.endDate, "PPP")
              ) : (
                <span>Pick a date</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <Calendar
              mode="single"
              selected={filters.endDate}
              modifiers={{
                ...(filters.startDate ? { startDate: filters.startDate } : {}),
                ...(filters.startDate && filters.endDate
                  ? {
                      inBetween: (date) =>
                        date > filters.startDate! && date < filters.endDate!,
                      endDate: filters.endDate,
                    }
                  : {}),
              }}
              modifiersStyles={{
                startDate: {
                  backgroundColor:
                    "color-mix(in srgb, var(--primary) 40%, transparent)",
                  color: "var(--foreground)",
                  borderTopRightRadius: filters.endDate ? "0px" : undefined,
                  borderBottomRightRadius: filters.endDate ? "0px" : undefined,
                },
                endDate: {
                  borderTopLeftRadius: "0px",
                  borderBottomLeftRadius: "0px",
                },
                inBetween: {
                  borderRadius: "0px",
                  backgroundColor:
                    "color-mix(in srgb, var(--primary) 20%, transparent)",
                  color: "var(--foreground)",
                },
              }}
              onSelect={(date) => {
                if (date) {
                  // If startDate exists and is after the new endDate, clear it
                  if (filters.startDate && date < filters.startDate) {
                    handleFiltersChange({
                      ...filters,
                      startDate: undefined,
                      endDate: date,
                    })
                  } else {
                    handleFiltersChange({
                      ...filters,
                      endDate: date,
                    })
                  }
                }
              }}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}

const ResetFilters = () => {
  const { handleFiltersChange, handleSortChange } = useAgentAnalytics()
  return (
    <Button
      variant="outline"
      onClick={() => {
        handleFiltersChange({
          status: statusFilterOptions,
          startDate: undefined,
          endDate: undefined,
        })
        handleSortChange({
          currentSortingRule: "updatedAt",
          updatedAt: "desc",
          createdAt: "desc",
          postAt: "desc",
        })
      }}
    >
      <FilterXIcon className="h-4 w-4" />
      Clear filters
    </Button>
  )
}
