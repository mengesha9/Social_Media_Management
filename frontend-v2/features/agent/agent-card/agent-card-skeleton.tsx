import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { PlayIcon } from "@heroicons/react/24/outline"
import { ChartBarIcon, Loader2 } from "lucide-react"
import React from "react"

export default function AgentCardSkeleton() {
  return (
    <div className="bg-background flex flex-col overflow-hidden rounded-md border">
      <div className="flex items-center px-4 py-3">
        <Skeleton className="h-5 w-24" />
      </div>
      <div className="bg-background -mx-px -mb-px flex flex-col rounded-md border p-4">
        <div className="flex flex-row items-start justify-between">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-8 w-8" />
            <div className="flex flex-col items-start gap-1">
              <Skeleton className="h-8 w-40" />
              <span className="text-muted-foreground bg-secondary flex items-center gap-1 rounded-md border px-1.75 py-0.75 text-xs opacity-50">
                Loading <Loader2 className="h-3.5 w-3.5 animate-spin" />
              </span>
            </div>
          </div>

          <Skeleton className="h-9 w-9" />
        </div>
        <div className="mt-8 grid grid-cols-1 gap-2 xl:grid-cols-2">
          <Button variant="outline" disabled>
            Analytics <ChartBarIcon className="h-4 w-4" />
          </Button>
          <Button disabled>
            Start agent <PlayIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
