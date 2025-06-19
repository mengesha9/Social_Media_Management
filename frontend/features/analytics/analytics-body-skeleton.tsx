import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import { Skeleton } from "@/components/ui/skeleton"
import React from "react"

export const tabs = [
  "All",
  "Posts",
  "Replies",
  "Interactions",
  "Permissions",
] as const

export default function AnalyticsBodySkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold md:text-xl">Activity</h2>
      </div>
      <div className="flex w-full flex-col gap-6 rounded-lg border">
        <div className="relative flex gap-4 border-b px-4 py-3 max-md:hidden">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-7 w-36" />
        </div>

        <div className="relative flex gap-4 rounded-xl px-2 xl:gap-8 2xl:gap-12">
          <div className="flex w-full items-center justify-center py-12">
            <AnimatedLogoOutline className="h-32 w-32" />
          </div>
        </div>
      </div>
    </div>
  )
}
