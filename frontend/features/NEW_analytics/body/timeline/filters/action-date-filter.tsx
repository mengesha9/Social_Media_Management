import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import {
  AgentActionFilters,
  AgentErrorFilters,
} from "@/features/NEW_analytics/analytics-provider"
import React, { useMemo } from "react"
import { Button } from "@/components/ui/button"
import { format } from "date-fns"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { CalendarIcon, CalendarXIcon } from "lucide-react"
import { cn } from "@/utils/ui/utils"

const isToday = (start: Date | undefined, end: Date | undefined) => {
  if (!start || !end) return false

  const startTarget = new Date()
  startTarget.setHours(0, 0, 0, 0)

  const endTarget = new Date()
  endTarget.setHours(23, 59, 59, 999)

  return start.getTime() === startTarget.getTime() && end.getTime() === endTarget.getTime()
}

const isYesterday = (start: Date | undefined, end: Date | undefined) => {
  if (!start || !end) return false
  const startTarget = new Date()
  startTarget.setDate(startTarget.getDate() - 1)
  startTarget.setHours(0, 0, 0, 0)

  const endTarget = new Date()
  endTarget.setDate(endTarget.getDate() - 1)
  endTarget.setHours(23, 59, 59, 999)

  return start.getTime() === startTarget.getTime() && end.getTime() === endTarget.getTime()
}

const isThisWeek = (start: Date | undefined, end: Date | undefined) => {
  if (!start || !end) return false
  const startTarget = new Date()
  startTarget.setHours(0, 0, 0, 0)

  const endTarget = new Date()
  endTarget.setDate(endTarget.getDate() - 7)
  endTarget.setHours(23, 59, 59, 999)

  return start.getTime() === startTarget.getTime() && end.getTime() === endTarget.getTime()
}

const getTodayRange = () => {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date()
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

const getYesterdayRange = () => {
  const start = new Date()
  start.setDate(start.getDate() - 1)
  start.setHours(0, 0, 0, 0)
  const end = new Date()
  end.setDate(end.getDate() - 1)
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

const getThisWeekRange = () => {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date()
  end.setDate(end.getDate() - 7)
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

export default function ActionDateFilter({
  filters,
  setFilters,
}: {
  filters: AgentActionFilters | AgentErrorFilters
  setFilters: (
    filters:
      | AgentActionFilters
      | AgentErrorFilters
      | ((prev: AgentActionFilters | AgentErrorFilters) => AgentActionFilters | AgentErrorFilters),
  ) => void
}) {
  const [todaySelected, yesterdaySelected, thisWeekSelected] = useMemo(() => {
    return [
      isToday(filters.startDate, filters.endDate),
      isYesterday(filters.startDate, filters.endDate),
      isThisWeek(filters.startDate, filters.endDate),
    ]
  }, [filters.startDate, filters.endDate])

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="flex flex-col min-w-0">
          <span className="text-sm font-medium">Before...</span>
          <DatePicker
            isEnd={true}
            value={filters.endDate}
            setValue={(date) => setFilters({ ...filters, endDate: date })}
          />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-sm font-medium">After...</span>
          <DatePicker
            isEnd={false}
            value={filters.startDate}
            setValue={(date) => setFilters({ ...filters, startDate: date })}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">From...</span>
        <div className="flex flex-wrap gap-2">
          <DatePresetToggle
            label="Today"
            onClick={() => {
              const { start, end } = getTodayRange()
              setFilters((prev) => ({
                ...prev,
                startDate: start,
                endDate: end,
              }))
            }}
            isActive={todaySelected}
          />
          <DatePresetToggle
            label="Yesterday"
            onClick={() => {
              const { start, end } = getYesterdayRange()
              setFilters((prev) => ({
                ...prev,
                startDate: start,
                endDate: end,
              }))
            }}
            isActive={yesterdaySelected}
          />
          <DatePresetToggle
            label="This week"
            onClick={() => {
              const { start, end } = getThisWeekRange()
              setFilters((prev) => ({
                ...prev,
                startDate: start,
                endDate: end,
              }))
            }}
            isActive={thisWeekSelected}
          />
          <DatePresetToggle
            label="All time"
            onClick={() => {
              setFilters((prev) => ({
                ...prev,
                startDate: undefined,
                endDate: undefined,
              }))
            }}
            isActive={filters.startDate === undefined && filters.endDate === undefined}
          />
        </div>
      </div>
    </>
  )
}

const DatePresetToggle = ({
  label,
  isActive,
  onClick,
}: {
  label: string
  isActive: boolean
  onClick: () => void
}) => {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-sm border px-1.5 py-1 text-sm transition-colors duration-75 select-none cursor-pointer",
        "bg-[var(--muted)]",
        isActive
          ? "text-foreground border-[var(--primary-button-bg)]/50"
          : "border-border hover:bg-accent text-muted-foreground hover:text-foreground"
      )}
      onClick={onClick}
    >
      <div className={cn(
        "flex size-4 items-center justify-center rounded border transition-all duration-100",
        isActive ? "border-[var(--primary-button-bg)]/50" : "border-border"
      )}>
        {isActive && (
          <div
            className={cn(
              "bg-[var(--primary-button-bg)] size-2.5 transition-all duration-100"
            )}
          />
        )}
      </div>
      {label}
    </div>
  )
}

const DatePicker = ({
  isEnd,
  value,
  setValue,
}: {
  isEnd: boolean
  value: Date | undefined
  setValue: (date: Date | undefined) => void
}) => {
  return (
    <div className="flex w-full items-center gap-1 min-w-0">
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="data-[empty=true]:text-muted-foreground flex-grow justify-start rounded-sm text-left font-normal min-w-0 truncate"
          >
            <CalendarIcon className="h-4 w-4 flex-shrink-0" />
            <span className="truncate">
              {value ? format(value, "PPP") : "Pick a date"}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-fit p-0" align="start">
          <Calendar
            mode="single"
            selected={value}
            onSelect={(date) => {
              if (isEnd) {
                date?.setHours(23, 59, 59, 999)
              }
              setValue(date)
            }}
          />
        </PopoverContent>
      </Popover>
      <Tooltip delayDuration={150}>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            className="flex-shrink-0 rounded-sm"
            size="icon"
            onClick={() => setValue(undefined)}
          >
            <CalendarXIcon className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent variant="outline">Clear</TooltipContent>
      </Tooltip>
    </div>
  )
}
