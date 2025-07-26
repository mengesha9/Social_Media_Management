import { Skeleton } from "@/components/ui/skeleton"
import { InfoIcon, ChevronLeftIcon, ChevronRightIcon, ChevronDownIcon, MoreVerticalIcon } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Button } from "@/components/ui/button"

export function AgentProfileCardSkeleton() {
  return (
    <div className="bg-card rounded-lg border p-3 sm:p-4 h-full relative flex flex-col">
      <InfoIcon className="absolute top-2 left-2 sm:top-3 sm:left-3 h-4 w-4 text-muted-foreground" />
      <div className="absolute top-2 right-2 sm:top-3 sm:right-3 flex items-center -space-x-1 sm:-space-x-2">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 sm:h-12 sm:w-12"
          disabled
        >
          <ChevronLeftIcon className="h-8 w-8 sm:h-12 sm:w-12" />
        </Button>
        <Button
          variant="ghost"
          size="icon" 
          className="h-8 w-8 sm:h-12 sm:w-12"
          disabled
        >
          <ChevronRightIcon className="h-5 w-5 sm:h-7 sm:w-7" />
        </Button>
      </div>
      
      <div className="flex-1 flex flex-col">
        <div className="flex items-center gap-4 mb-4 sm:mb-6 mt-4">
          <Skeleton className="w-14 h-14 sm:w-16 sm:h-16 rounded-full" />
          <div className="flex-1 min-w-0">
            <Skeleton className="h-5 sm:h-6 w-32 mb-1.5 sm:mb-2" />
            <Skeleton className="h-4 sm:h-5 w-16 rounded-md" />
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-2 sm:gap-3 flex-1">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-muted/30 rounded-lg p-2.5 sm:p-3 flex flex-col">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <div className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-muted" />
                <Skeleton className="h-3 w-16" />
              </div>
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function TimeTrackerCardSkeleton() {
  return (
    <div className="bg-card rounded-lg border p-3 sm:p-4 h-full flex flex-col relative">
      <div className="flex items-start justify-between mb-auto">
        <Skeleton className="h-4 sm:h-5 w-20" />
        <InfoIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-muted-foreground" />
      </div>
      
      <div className="flex-1 flex items-center justify-center">
        <div className="relative">
          <Skeleton className="w-36 h-36 sm:w-48 sm:h-48 rounded-full" />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <Skeleton className="h-7 sm:h-8 w-20 sm:w-24 mb-1" />
            <Skeleton className="h-4 w-14 sm:w-16" />
          </div>
        </div>
      </div>
      
      <div className="flex items-center gap-1 -mt-3 sm:-mt-4">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-20 ml-auto" />
      </div>
    </div>
  )
}

export function EvolutionCardSkeleton() {
  return (
    <div className="bg-card rounded-lg border p-3 sm:p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <h3 className="font-semibold text-sm sm:text-base">Evolution</h3>
        <Tooltip>
          <TooltipTrigger asChild>
            <button className="text-muted-foreground hover:text-foreground transition-colors">
              <InfoIcon className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent variant="outline" side="bottom" sideOffset={8}>
            Track your agent's evolution over time.<br />
            Run your agent for 3-7 days to see optimal finetuning results.
          </TooltipContent>
        </Tooltip>
      </div>
      
      <div className="flex-1 flex items-center justify-center">
        <Skeleton className="h-full w-full" />
      </div>
    </div>
  )
}

export function RecentActionsCardSkeleton() {
  return (
    <div className="bg-card rounded-lg border h-full flex flex-col relative">
      <div className="px-3 sm:px-4 pt-3 sm:pt-4 pb-2 flex items-center justify-between">
        <Skeleton className="h-4 sm:h-5 w-28" />
        <Tooltip>
          <TooltipTrigger asChild>
            <button className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition-colors">
              <InfoIcon className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent variant="outline" side="bottom" sideOffset={8}>
            Recent agent activity.<br />
            Click any action to view details in analytics.
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="mx-3 sm:mx-4 border-b border-border/30" />
      
      <div className="flex-1 overflow-hidden px-3 sm:px-4">
        <div className="overflow-y-auto max-h-full pt-1 pb-1">
          {[...Array(3)].map((_, i) => (
            <div key={i}>
              <div className="flex items-center justify-between gap-2 py-2">
                <div className="flex-1 min-w-0 flex items-center gap-2.5">
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="h-4 w-full max-w-[150px] sm:max-w-[200px]" />
                </div>
                <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0" disabled>
                  <MoreVerticalIcon className="h-3.5 w-3.5" />
                </Button>
              </div>
              {i < 2 && <div className="mx-2 border-b border-border/30" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function CalendarViewCardSkeleton() {
  return (
    <div className="bg-card rounded-lg border p-3 sm:p-4 h-full flex flex-col relative">
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <Tooltip>
          <TooltipTrigger asChild>
            <button className="absolute top-3 left-3 text-muted-foreground hover:text-foreground transition-colors">
              <InfoIcon className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent variant="outline" side="bottom" sideOffset={8}>
            Your scheduled posts appear here.<br />
            When you approve an action with a scheduled time,<br />
            it will show up on this calendar as a 15-minute block.
          </TooltipContent>
        </Tooltip>
        <div className="absolute left-1/2 transform -translate-x-1/2">
          <Skeleton className="h-4 sm:h-5 w-28" />
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Skeleton className="h-7 sm:h-8 w-14" />
          <Button variant="ghost" size="icon" className="h-7 sm:h-8 w-7 sm:w-8" disabled>
            <ChevronLeftIcon className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 sm:h-8 w-7 sm:w-8" disabled>
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Day headers */}
        <div className="grid grid-cols-8 gap-0 mb-2">
          <div className="w-14 sm:w-16"></div>
          {[...Array(7)].map((_, i) => (
            <div key={i} className="text-center px-1 sm:px-2">
              <Skeleton className="h-3 w-8 mx-auto mb-1" />
              <Skeleton className="h-4 w-6 mx-auto" />
            </div>
          ))}
        </div>
        
        {/* Time grid skeleton */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="relative">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="grid grid-cols-8 gap-0 h-[60px] border-t border-muted">
                <Skeleton className="h-4 w-10 mr-2 sm:mr-3 mt-2 ml-auto" />
                {[...Array(7)].map((_, j) => (
                  <div key={j} className="relative border-l border-dashed border-muted" />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function DailyReportCardSkeleton() {
  return (
    <div className="bg-card rounded-lg border p-3 sm:p-4 h-full flex flex-col">
      <div className="flex items-start justify-between mb-3 sm:mb-4">
        <Skeleton className="h-4 sm:h-5 w-24" />
        <InfoIcon className="h-4 w-4 text-muted-foreground" />
      </div>
      
      <div className="flex items-baseline gap-1.5 sm:gap-2 mb-3 sm:mb-4">
        <Skeleton className="h-7 sm:h-8 w-16" />
        <Skeleton className="h-4 w-28 sm:w-32" />
      </div>
      
      <div className="flex-1 overflow-hidden">
        <div className="space-y-1.5 sm:space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="border-t pt-1.5 sm:pt-2">
              <div className="w-full flex items-center justify-between px-1.5 sm:px-2 py-1">
                <Skeleton className="h-4 w-24" />
                <ChevronDownIcon className="h-4 w-4 text-muted-foreground" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}