import { getAgentActions } from "@/fetches/agent/getAgentActions"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { UserInfo } from "@/types/user"
import React from "react"
import { OverviewDataViewClient } from "./overview-data-view-client"
import { Skeleton } from "@/components/ui/skeleton"
import BuildAgentDropdown from "@/features/navigation/right-side-menu/build-agent-dropdown"

interface OverviewDataViewProps {
  user: UserInfo<{ withAgents: true; withCredentials: true }>
}

export default async function OverviewDataView({
  user,
}: OverviewDataViewProps) {
  const { data, error } = await getAgentActions({
    userId: user.id,
    from: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
    to: new Date(),
    includeLastPeriod: true,
  })
  
  const recentActions = error || !data ? { thisPeriod: [], lastPeriod: [] } : data
  
  return (
    <OverviewDataViewClient user={user} recentActions={recentActions} userWithAgents={user}>
      <BuildAgentDropdown />
    </OverviewDataViewClient>
  )
}

export function OverviewDataViewSkeleton() {
  return (
    <div className="space-y-4">
      {/* Stats cards skeleton */}
      <div className="bg-background-elevated rounded-lg border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Skeleton className="h-7 w-32 rounded-full" />
            <Skeleton className="h-7 w-40 rounded-full" />
          </div>
          <div className="flex items-center gap-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex flex-col items-center">
                <Skeleton className="h-7 w-12 mb-1" />
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>
      
      {/* Original skeleton */}
      <div className="bg-card flex flex-col rounded-lg border">
        <div className="flex flex-col gap-2 p-3 md:gap-4 md:p-4">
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
    </div>
  )
}
