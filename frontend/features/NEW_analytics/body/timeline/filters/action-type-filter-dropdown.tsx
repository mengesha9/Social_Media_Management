"use client"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { Button } from "@/components/ui/button"
import { FilterIcon, CheckIcon, CalendarIcon } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { format } from "date-fns"
import React, { useState } from "react"
import { cn } from "@/utils/ui/utils"

export default function ActionTypeFilterDropdown() {
  const { filters, setFilters, agentData } = useAgentAnalytics()
  const [startDate, setStartDate] = useState<Date | undefined>(filters.startDate)
  const [endDate, setEndDate] = useState<Date | undefined>(filters.endDate)
  const [isStartDateOpen, setIsStartDateOpen] = useState(false)
  const [isEndDateOpen, setIsEndDateOpen] = useState(false)

  const handleActionTypeToggle = (actionType: string) => {
    setFilters((prev) => ({
      ...prev,
      actionType: prev.actionType.includes(actionType as any)
        ? prev.actionType.filter((type) => type !== actionType)
        : [...prev.actionType, actionType as any],
    }))
  }

  const handleApprovalStateToggle = (state: string) => {
    setFilters((prev) => ({
      ...prev,
      approvalState: prev.approvalState.includes(state as any)
        ? prev.approvalState.filter((s) => s !== state)
        : [...prev.approvalState, state as any],
    }))
  }

  const handlePresetDate = (preset: 'today' | 'yesterday' | 'week' | 'all') => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    const todayEnd = new Date()
    todayEnd.setHours(23, 59, 59, 999)

    switch (preset) {
      case 'today':
        setFilters((prev) => ({
          ...prev,
          startDate: today,
          endDate: todayEnd,
        }))
        setStartDate(today)
        setEndDate(todayEnd)
        break
      case 'yesterday':
        const yesterday = new Date(today)
        yesterday.setDate(yesterday.getDate() - 1)
        const yesterdayEnd = new Date(todayEnd)
        yesterdayEnd.setDate(yesterdayEnd.getDate() - 1)
        setFilters((prev) => ({
          ...prev,
          startDate: yesterday,
          endDate: yesterdayEnd,
        }))
        setStartDate(yesterday)
        setEndDate(yesterdayEnd)
        break
      case 'week':
        const weekAgo = new Date(today)
        weekAgo.setDate(weekAgo.getDate() - 7)
        setFilters((prev) => ({
          ...prev,
          startDate: weekAgo,
          endDate: todayEnd,
        }))
        setStartDate(weekAgo)
        setEndDate(todayEnd)
        break
      case 'all':
        setFilters((prev) => ({
          ...prev,
          startDate: undefined,
          endDate: undefined,
        }))
        setStartDate(undefined)
        setEndDate(undefined)
        break
    }
  }

  const getFilterCount = () => {
    let count = 0
    if (agentData.client === "twitter") count += filters.actionType.length
    count += filters.approvalState.length
    if (filters.startDate || filters.endDate) count += 1
    return count
  }

  const getFilterLabel = () => {
    const count = getFilterCount()
    if (count === 0) return "All actions"
    return `${count} filters`
  }

  const isPresetActive = (preset: string) => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayEnd = new Date()
    todayEnd.setHours(23, 59, 59, 999)

    switch (preset) {
      case 'today':
        return filters.startDate?.getTime() === today.getTime() && 
               filters.endDate?.getTime() === todayEnd.getTime()
      case 'yesterday':
        const yesterday = new Date(today)
        yesterday.setDate(yesterday.getDate() - 1)
        const yesterdayEnd = new Date(todayEnd)
        yesterdayEnd.setDate(yesterdayEnd.getDate() - 1)
        return filters.startDate?.getTime() === yesterday.getTime() && 
               filters.endDate?.getTime() === yesterdayEnd.getTime()
      case 'week':
        const weekAgo = new Date(today)
        weekAgo.setDate(weekAgo.getDate() - 7)
        return filters.startDate?.getTime() === weekAgo.getTime() && 
               filters.endDate?.getTime() === todayEnd.getTime()
      case 'all':
        return !filters.startDate && !filters.endDate
      default:
        return false
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="default" className="gap-1.5 sm:gap-2 text-xs sm:text-sm px-3 sm:px-4">
          <FilterIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span>{getFilterLabel()}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent 
        align="end" 
        className="w-[calc(100vw-2rem)] sm:w-[380px] max-w-[380px] p-0"
      >
        <div className="p-4 pb-2">
          <DropdownMenuLabel className="text-base font-semibold p-0">Filters</DropdownMenuLabel>
        </div>
        
        {/* Date Filters Section */}
        <div className="px-4 pb-3">
          <div className="text-sm font-medium mb-3">From...</div>
          <div className="flex gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePresetDate('today')}
              className={`h-8 transition-[background-color,transform] duration-150 ${
                isPresetActive('today')
                  ? '!bg-foreground !text-background !border-foreground hover:!bg-foreground/90'
                  : 'hover:bg-muted'
              }`}
            >
              Today
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePresetDate('yesterday')}
              className={`h-8 transition-[background-color,transform] duration-150 ${
                isPresetActive('yesterday')
                  ? '!bg-foreground !text-background !border-foreground hover:!bg-foreground/90'
                  : 'hover:bg-muted'
              }`}
            >
              Yesterday
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePresetDate('week')}
              className={`h-8 transition-[background-color,transform] duration-150 ${
                isPresetActive('week')
                  ? '!bg-foreground !text-background !border-foreground hover:!bg-foreground/90'
                  : 'hover:bg-muted'
              }`}
            >
              This week
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePresetDate('all')}
              className={`h-8 transition-[background-color,transform] duration-150 ${
                isPresetActive('all')
                  ? '!bg-foreground !text-background !border-foreground hover:!bg-foreground/90'
                  : 'hover:bg-muted'
              }`}
            >
              All time
            </Button>
          </div>
          
          <div className="grid grid-cols-2 gap-3 mt-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">After...</label>
              <Popover open={isStartDateOpen} onOpenChange={setIsStartDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal h-9 mt-1",
                      !startDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "MMM d, yyyy") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={(date) => {
                      setStartDate(date)
                      setFilters((prev) => ({ ...prev, startDate: date }))
                      setIsStartDateOpen(false)
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            
            <div>
              <label className="text-xs font-medium text-muted-foreground">Before...</label>
              <Popover open={isEndDateOpen} onOpenChange={setIsEndDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal h-9 mt-1",
                      !endDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate ? format(endDate, "MMM d, yyyy") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={endDate}
                    onSelect={(date) => {
                      setEndDate(date)
                      setFilters((prev) => ({ ...prev, endDate: date }))
                      setIsEndDateOpen(false)
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>
        
        <DropdownMenuSeparator />
        
        {agentData.client === "twitter" && (
          <>
            <div className="px-4 py-3">
              <div className="text-sm font-medium mb-2">Action Type</div>
              <div className="space-y-1">
                {[
                  { value: "post", label: "Posts" },
                  { value: "reply", label: "Replies" },
                  { value: "like", label: "Likes" },
                  { value: "repost", label: "Reposts" },
                  { value: "quote", label: "Quotes" },
                ].map((option) => (
                  <div
                    key={option.value}
                    className="flex cursor-pointer select-none items-center rounded-md px-2 py-2 text-sm outline-none transition-all hover:bg-accent/80 active:scale-[0.98]"
                    onClick={() => handleActionTypeToggle(option.value)}
                  >
                    <div className={`mr-2 h-4 w-4 rounded border flex items-center justify-center transition-colors ${
                      filters.actionType.includes(option.value as any)
                        ? 'border-primary bg-primary'
                        : 'border-input'
                    }`}>
                      <CheckIcon 
                        className={`h-3 w-3 text-primary-foreground ${
                          filters.actionType.includes(option.value as any) 
                            ? 'opacity-100' 
                            : 'opacity-0'
                        }`} 
                      />
                    </div>
                    <span>{option.label}</span>
                  </div>
                ))}
              </div>
            </div>
            <DropdownMenuSeparator />
          </>
        )}
        
        <div className="px-4 py-3">
          <div className="text-sm font-medium mb-2">Status</div>
          <div className="space-y-1">
            {[
              { value: "pending", label: "Pending" },
              { value: "scheduled", label: "Scheduled" },
              { value: "approved", label: "Posted" },
              { value: "rejected", label: "Rejected" },
            ].map((option) => (
              <div
                key={option.value}
                className="flex cursor-pointer select-none items-center rounded-md px-2 py-2 text-sm outline-none transition-all hover:bg-accent/80 active:scale-[0.98]"
                onClick={() => handleApprovalStateToggle(option.value)}
              >
                <div className={`mr-2 h-4 w-4 rounded border flex items-center justify-center transition-colors ${
                  filters.approvalState.includes(option.value as any)
                    ? 'border-primary bg-primary'
                    : 'border-input'
                }`}>
                  <CheckIcon 
                    className={`h-3 w-3 text-primary-foreground ${
                      filters.approvalState.includes(option.value as any) 
                        ? 'opacity-100' 
                        : 'opacity-0'
                    }`} 
                  />
                </div>
                <span>{option.label}</span>
              </div>
            ))}
          </div>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}