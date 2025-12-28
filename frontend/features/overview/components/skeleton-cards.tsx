import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ChevronLeftIcon, ChevronRightIcon, InfoIcon, MoreVerticalIcon } from "lucide-react"

export function AgentProfileCardSkeleton() {
  return (
    <div className="bg-card relative flex h-full flex-col rounded-lg border p-3 sm:p-4">
      <InfoIcon className="text-muted-foreground absolute top-2 left-2 h-4 w-4 sm:top-3 sm:left-3" />
      <div className="absolute top-2 right-2 flex items-center -space-x-1 sm:top-3 sm:right-3 sm:-space-x-2">
        <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-12 sm:w-12" disabled>
          <ChevronLeftIcon className="h-8 w-8 sm:h-12 sm:w-12" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-12 sm:w-12" disabled>
          <ChevronRightIcon className="h-5 w-5 sm:h-7 sm:w-7" />
        </Button>
      </div>

      <div className="flex flex-1 flex-col">
        <div className="mt-4 mb-4 flex items-center gap-4 sm:mb-6">
          <Skeleton className="h-14 w-14 rounded-full sm:h-16 sm:w-16" />
          <div className="min-w-0 flex-1">
            <Skeleton className="mb-1.5 h-5 w-32 sm:mb-2 sm:h-6" />
            <Skeleton className="h-4 w-16 rounded-md sm:h-5" />
          </div>
        </div>

        <div className="grid flex-1 grid-cols-2 gap-2 sm:gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-muted/30 flex flex-col rounded-lg p-2.5 sm:p-3">
              <div className="text-muted-foreground mb-1 flex items-center gap-2">
                <div className="bg-muted h-3 w-3 rounded-full sm:h-3.5 sm:w-3.5" />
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

export function RecentActionsCardSkeleton() {
  return (
    <div className="bg-card relative flex h-full flex-col rounded-lg border">
      <div className="flex items-center justify-between px-3 pt-3 pb-2 sm:px-4 sm:pt-4">
        <Skeleton className="h-4 w-28 sm:h-5" />
        <Tooltip>
          <TooltipTrigger asChild>
            <button className="text-muted-foreground hover:text-foreground absolute top-3 right-3 transition-colors">
              <InfoIcon className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent variant="outline" side="bottom" sideOffset={8}>
            Recent agent activity.
            <br />
            Click any action to view details in analytics.
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="border-border/30 mx-3 border-b sm:mx-4" />

      <div className="flex-1 overflow-hidden px-3 sm:px-4">
        <div className="max-h-full overflow-y-auto pt-1 pb-1">
          {[...Array(3)].map((_, i) => (
            <div key={i}>
              <div className="flex items-center justify-between gap-2 py-2">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="h-4 w-full max-w-[150px] sm:max-w-[200px]" />
                </div>
                <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0" disabled>
                  <MoreVerticalIcon className="h-3.5 w-3.5" />
                </Button>
              </div>
              {i < 2 && <div className="border-border/30 mx-2 border-b" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function CalendarViewCardSkeleton() {
  return (
    <div className="bg-card relative flex h-full flex-col rounded-lg border p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between sm:mb-4">
        <Tooltip>
          <TooltipTrigger asChild>
            <button className="text-muted-foreground hover:text-foreground absolute top-3 left-3 transition-colors">
              <InfoIcon className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent variant="outline" side="bottom" sideOffset={8}>
            Your scheduled posts appear here.
            <br />
            When you approve an action with a scheduled time,
            <br />
            it will show up on this calendar as a 15-minute block.
          </TooltipContent>
        </Tooltip>
        <div className="absolute left-1/2 -translate-x-1/2 transform">
          <Skeleton className="h-4 w-28 sm:h-5" />
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Skeleton className="h-7 w-14 sm:h-8" />
          <Button variant="ghost" size="icon" className="h-7 w-7 sm:h-8 sm:w-8" disabled>
            <ChevronLeftIcon className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 sm:h-8 sm:w-8" disabled>
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Day headers */}
        <div className="mb-2 grid grid-cols-8 gap-0">
          <div className="w-14 sm:w-16"></div>
          {[...Array(7)].map((_, i) => (
            <div key={i} className="px-1 text-center sm:px-2">
              <Skeleton className="mx-auto mb-1 h-3 w-8" />
              <Skeleton className="mx-auto h-4 w-6" />
            </div>
          ))}
        </div>

        {/* Time grid skeleton */}
        <div className="flex-1 overflow-x-hidden overflow-y-auto">
          <div className="relative">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="border-muted grid h-[60px] grid-cols-8 gap-0 border-t">
                <Skeleton className="mt-2 mr-2 ml-auto h-4 w-10 sm:mr-3" />
                {[...Array(7)].map((_, j) => (
                  <div key={j} className="border-muted relative border-l border-dashed" />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function BucketProfileCardSkeleton() {
  return (
    <div className="bg-card relative flex h-full flex-col rounded-lg border p-3 sm:p-4">
      <InfoIcon className="text-muted-foreground absolute top-2 left-2 h-4 w-4 sm:top-3 sm:left-3" />
      <div className="absolute top-2 right-2 flex items-center -space-x-1 sm:top-3 sm:right-3 sm:-space-x-2">
        <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-12 sm:w-12" disabled>
          <ChevronLeftIcon className="h-8 w-8 sm:h-12 sm:w-12" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-12 sm:w-12" disabled>
          <ChevronRightIcon className="h-5 w-5 sm:h-7 sm:w-7" />
        </Button>
      </div>

      <div className="flex flex-1 flex-col">
        <div className="mt-4 mb-4 flex items-center gap-4 sm:mb-6">
          <Skeleton className="h-14 w-14 rounded-full sm:h-16 sm:w-16" />
          <div className="min-w-0 flex-1">
            <Skeleton className="mb-1.5 h-5 w-32 sm:mb-2 sm:h-6" />
            <Skeleton className="h-4 w-16 rounded-md sm:h-5" />
          </div>
        </div>

        <div className="grid flex-1 grid-cols-2 gap-2 sm:gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-muted/30 flex flex-col rounded-lg p-2.5 sm:p-3">
              <div className="text-muted-foreground mb-1 flex items-center gap-2">
                <Skeleton className="h-3 w-3 rounded-full sm:h-3.5 sm:w-3.5" />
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
