import PageHeader from "@/components/interface/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { OverviewAgentListSkeleton } from "./overview-agent-list"
import { Button } from "@/components/ui/button"
import { ChevronRightIcon } from "lucide-react"

export default function OverviewPageSkeleton() {
  return (
    <div className="flex flex-col">
      <PageHeader>
        Welcome, <Skeleton className="inline-block h-[1.2em] w-24 align-baseline" />
      </PageHeader>
      <p className="text-muted-foreground text-sm -mt-3 mb-4">Monitor your agents and track their performance</p>
      <div className="flex gap-3">
        <div className="flex flex-grow flex-col gap-3">
          <OverviewDataViewSkeletonWithButton />
          <OverviewAgentListSkeleton />
        </div>
      </div>
    </div>
  )
}

function OverviewDataViewSkeletonWithButton() {
  return (
    <div className="bg-card flex flex-col rounded-lg border">
      <div className="flex flex-col gap-2 p-3 md:gap-4 md:p-4">
        {/* Build new Agent button skeleton */}
        <div className="flex justify-end mb-2">
          <Button disabled>
            Build new Agent
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
        </div>
        <div className="bg-background-elevated flex flex-col gap-3 rounded-lg border p-4 pb-0 md:gap-4">
          <h3 className="text-lg font-medium">Total agents running</h3>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-[36px] w-[16px]" />
          </div>

          <div className="-mx-4 flex flex-row justify-end border-t px-4 py-1 md:py-2">
            <Skeleton className="h-[20px] w-[90px]" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-4">
          <div className="bg-background-elevated flex-1 rounded-lg border p-4">
            <h3 className="mb-4 text-sm font-medium">Total interactions</h3>
            <div className="flex flex-row items-end justify-between">
              <Skeleton className="h-[36px] w-[16px]" />
              <Skeleton className="h-[26px] w-[60px] rounded-lg" />
            </div>
          </div>
          <div className="bg-background-elevated flex-1 rounded-lg border p-4">
            <h3 className="mb-4 text-sm font-medium">Uptime and reliability</h3>
            <div className="flex flex-row items-end justify-between">
              <Skeleton className="h-[36px] w-[80px]" />
              <Skeleton className="h-[26px] w-[52px] rounded-lg" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
