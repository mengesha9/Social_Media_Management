import PageHeader from "@/components/interface/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { OverviewAgentListSkeleton } from "./overview-agent-list"
import { Button } from "@/components/ui/button"
import { ChevronRightIcon, UsersIcon, CheckCircleIcon, ZapIcon, ChevronLeftIcon, MoreVerticalIcon, InfoIcon, AtSignIcon, HashIcon, CalendarIcon } from "lucide-react"

export default function OverviewPageSkeleton() {
  return (
    <div className="flex flex-col">
      <PageHeader>
        Welcome, <Skeleton className="inline-block h-[1.2em] w-24 align-baseline" />
      </PageHeader>
      <p className="text-muted-foreground text-sm -mt-3 mb-4">Monitor your agents and track their performance</p>
      <div className="flex gap-3">
        <div className="flex flex-grow flex-col gap-3">
          <OverviewDataViewSkeleton />
          <OverviewAgentListSkeleton />
        </div>
      </div>
    </div>
  )
}

function OverviewDataViewSkeleton() {
  return (
    <div className="space-y-4">
      <div className="bg-card flex flex-col rounded-lg border">
        <div className="flex flex-col gap-3 p-3 md:p-4">
          {/* Header Section - Active Agents and Build Button + Stats */}
          <div className="flex items-start justify-between">
            {/* Active Agents Card Skeleton */}
            <div className="flex flex-col items-start max-w-[160px]">
              <Skeleton className="h-4 w-20 mb-1" />
              <Skeleton className="h-8 w-[88px] rounded-full mt-1 mb-1" />
              <Skeleton className="h-8 w-36" />
            </div>
            
            <div className="flex flex-col gap-3">
              {/* Build Agent Button */}
              <Button disabled>
                Build new Agent
                <ChevronRightIcon className="h-4 w-4" />
              </Button>
              
              {/* Stats Section */}
              <div className="flex items-center gap-6">
                {/* Twins Stat */}
                <div className="flex items-end -space-x-6 text-muted-foreground">
                  <div className="flex flex-col items-start w-12">
                    <UsersIcon className="h-5 w-5 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground mt-1 whitespace-nowrap">Twins</span>
                  </div>
                  <Skeleton className="h-12 w-16 mb-4" />
                </div>
                
                {/* Approved Stat */}
                <div className="flex items-end -space-x-6 text-muted-foreground">
                  <div className="flex flex-col items-start w-12">
                    <CheckCircleIcon className="h-5 w-5 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground mt-1 whitespace-nowrap">Approved</span>
                  </div>
                  <Skeleton className="h-12 w-16 mb-4" />
                </div>
                
                {/* Actions Stat */}
                <div className="flex items-end -space-x-6 text-muted-foreground">
                  <div className="flex flex-col items-start w-12">
                    <ZapIcon className="h-5 w-5 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground mt-1 whitespace-nowrap">Actions</span>
                  </div>
                  <Skeleton className="h-12 w-16 mb-4" />
                </div>
              </div>
            </div>
          </div>

          {/* Grid Layout Section */}
          <div className="grid grid-cols-4 gap-3 auto-rows-[260px]">
            {/* Row 1 */}
            {/* Agent Profile Card Skeleton */}
            <div className="bg-card rounded-lg border p-4 h-full relative flex flex-col">
              <InfoIcon className="absolute top-3 left-3 h-4 w-4 text-muted-foreground" />
              <div className="absolute top-3 right-3 flex items-center -space-x-2">
                <Button variant="ghost" size="icon" className="h-12 w-12" disabled>
                  <ChevronLeftIcon className="h-12 w-12" />
                </Button>
                <Button variant="ghost" size="icon" className="h-12 w-12" disabled>
                  <ChevronRightIcon className="h-7 w-7" />
                </Button>
              </div>
              
              <div className="flex-1 flex flex-col">
                <div className="flex items-center gap-4 mb-6 mt-4">
                  <Skeleton className="w-16 h-16 rounded-full" />
                  <div className="flex-1 min-w-0">
                    <Skeleton className="h-6 w-32 mb-2" />
                    <Skeleton className="h-5 w-16 rounded-md" />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-3 flex-1">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="bg-muted/30 rounded-lg p-3 flex flex-col">
                      <div className="flex items-center gap-2 text-muted-foreground mb-1">
                        <div className="w-3.5 h-3.5 rounded-full bg-muted" />
                        <Skeleton className="h-3 w-16" />
                      </div>
                      <Skeleton className="h-4 w-20" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            
            {/* Daily Report Card Skeleton */}
            <div className="bg-card rounded-lg border p-4 h-full flex flex-col">
              <div className="flex items-start justify-between mb-4">
                <Skeleton className="h-5 w-24" />
                <InfoIcon className="h-4 w-4 text-muted-foreground" />
              </div>
              
              <div className="flex items-baseline gap-2 mb-4">
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-4 w-32" />
              </div>
              
              <div className="flex-1 overflow-hidden">
                <div className="space-y-2">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="border-t pt-2">
                      <div className="w-full flex items-center justify-between px-2 py-1">
                        <Skeleton className="h-4 w-24" />
                        <ChevronLeftIcon className="h-4 w-4 text-muted-foreground rotate-270" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            
            {/* Time Tracker Card Skeleton */}
            <div className="bg-card rounded-lg border p-4 h-full flex flex-col relative">
              <div className="flex items-start justify-between mb-auto">
                <Skeleton className="h-5 w-20" />
                <InfoIcon className="h-4 w-4 text-muted-foreground" />
              </div>
              
              <div className="flex-1 flex items-center justify-center">
                <div className="relative">
                  <Skeleton className="w-48 h-48 rounded-full" />
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <Skeleton className="h-8 w-24 mb-1" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-1 -mt-4">
                <Skeleton className="h-8 w-24" />
                <Skeleton className="h-8 w-20 ml-auto" />
              </div>
            </div>
            
            {/* Evolution Card Skeleton */}
            <div className="bg-card rounded-lg border p-4 h-full flex flex-col row-span-2">
              <div className="flex items-center justify-between mb-4">
                <Skeleton className="h-5 w-20" />
                <InfoIcon className="h-4 w-4 text-muted-foreground" />
              </div>
              
              <div className="flex-1 flex items-center justify-center p-6">
                <div className="relative w-full h-full max-w-sm mx-auto">
                  <div className="absolute inset-0 border-2 border-dashed border-primary/30 rounded-lg" />
                  <div className="relative h-full flex flex-col items-center justify-center text-center px-6">
                    <Skeleton className="h-16 w-16 rounded-full mb-4" />
                    <Skeleton className="h-4 w-64 mb-2" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                </div>
              </div>
            </div>
            
            {/* Row 2 */}
            {/* Recent Actions Card Skeleton */}
            <div className="bg-card rounded-lg border h-full flex flex-col">
              <div className="px-4 pt-4 pb-2 flex items-center justify-between">
                <Skeleton className="h-5 w-28" />
                <InfoIcon className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="mx-4 border-b border-border/30" />
              
              <div className="flex-1 overflow-hidden px-4">
                <div className="overflow-y-auto max-h-full pt-1 pb-1">
                  {[...Array(3)].map((_, i) => (
                    <div key={i}>
                      <div className="flex items-center justify-between gap-2 py-2">
                        <div className="flex-1 min-w-0 flex items-center gap-2.5">
                          <Skeleton className="h-3 w-12" />
                          <Skeleton className="h-4 w-full max-w-[200px]" />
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
            
            {/* Calendar View Card Skeleton */}
            <div className="bg-card rounded-lg border p-4 h-full flex flex-col col-span-2">
              <div className="flex items-center justify-between mb-4 relative">
                <InfoIcon className="absolute left-3 top-0 h-4 w-4 text-muted-foreground" />
                <div className="absolute left-1/2 transform -translate-x-1/2">
                  <Skeleton className="h-5 w-28" />
                </div>
                <div className="ml-auto flex items-center gap-1">
                  <Skeleton className="h-8 w-14" />
                  <Button variant="ghost" size="icon" className="h-8 w-8" disabled>
                    <ChevronLeftIcon className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" disabled>
                    <ChevronRightIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              
              <div className="flex-1 overflow-hidden flex flex-col">
                {/* Day headers */}
                <div className="grid grid-cols-8 gap-0 mb-2">
                  <div className="w-16"></div>
                  {[...Array(7)].map((_, i) => (
                    <div key={i} className="text-center px-2">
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
                        <Skeleton className="h-4 w-10 mr-3 mt-2 ml-auto" />
                        {[...Array(7)].map((_, j) => (
                          <div key={j} className="relative border-l border-dashed border-muted" />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
