import { getAgentActions } from "@/fetches/agent/getAgentActions"
import { UserInfo } from "@/types/user"
import React, { Suspense } from "react"
import { OverviewDataViewClient } from "./overview-data-view-client"
import { Skeleton } from "@/components/ui/skeleton"

interface OverviewDataViewProps {
  user: UserInfo
}

export default async function OverviewDataView({
  user,
}: OverviewDataViewProps) {
  return (
    <Suspense fallback={<OverviewDataViewSkeleton />}>
      <OverviewDataViewInner user={user} />
    </Suspense>
  )
}

async function OverviewDataViewInner({ user }: OverviewDataViewProps) {
  const { data, error } = await getAgentActions({
    userId: user.id,
    from: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
    to: new Date(),
    includeLastPeriod: true,
  })
  if (error || !data) {
    return <></>
  }
  return <OverviewDataViewClient user={user} recentActions={data} />
}

export function OverviewDataViewSkeleton() {
  return (
    <div className="bg-card flex flex-col rounded-lg border">
      <div className="flex flex-col gap-2 p-3 md:gap-4 md:p-4">
        <h2 className="text-lg font-medium">Overview</h2>
        <div className="bg-background-elevated flex flex-col gap-3 rounded-lg border p-4 pb-0 md:gap-4">
          <h3 className="text-lg font-medium">Total agents running</h3>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-9 w-12" />
            <div className="text-muted-foreground flex flex-row items-center gap-1 text-sm">
              /<Skeleton className="h-4 w-8" /> concurrent agents
            </div>
          </div>

          <div className="-mx-4 flex flex-row justify-end border-t px-4 py-1 md:py-2">
            <Skeleton className="h-9 w-21" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-4">
          <div className="bg-background-elevated flex-1 rounded-lg border p-4">
            <h3 className="mb-4 text-sm font-medium">Total interactions</h3>
            <div className="flex flex-row items-end justify-between">
              <Skeleton className="h-9 w-24" />
              <Skeleton className="h-6.5 w-15.5" />
            </div>
          </div>
          <div className="bg-background-elevated flex-1 rounded-lg border p-4">
            <h3 className="mb-4 text-sm font-medium">Uptime and reliability</h3>
            <div className="flex flex-row items-end justify-between">
              <Skeleton className="h-9 w-24" />
              <Skeleton className="h-6.5 w-15.5" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
