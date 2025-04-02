import { Button } from "@/components/ui/button"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import { cn } from "@/lib/utils"
import { CalendarIcon } from "lucide-react"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { format } from "date-fns"
import { Calendar } from "@/components/ui/calendar"

export default function OperationDateFilter() {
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
