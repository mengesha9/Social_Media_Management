import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { PlayIcon } from "@heroicons/react/24/outline"
import { ChartBarIcon } from "lucide-react"
import StatusBadge from "./status-badge"

export default function AgentCardSkeleton() {
  return (
    <div className="bg-dark-elevated flex flex-col overflow-hidden rounded-md border">
      <div className="flex items-center px-3.5 py-2 xl:px-4 xl:py-3">
        <Skeleton className="h-5 w-24" />
      </div>
      <div className="bg-dark-elevated -mx-px -mb-px flex flex-col rounded-md border p-3.5 xl:p-4">
        <div className="flex flex-row items-start justify-between">
          <div className="flex flex-col gap-1.5 xl:gap-2">
            <Skeleton className="h-9 w-9 border border-transparent xl:h-11 xl:w-11" />
            <div className="flex flex-col items-start gap-1.5 xl:gap-2">
              <Skeleton className="h-7 w-40 xl:h-8" />
              <StatusBadge status="loading" />
            </div>
          </div>

          <Skeleton className="h-9 w-9 border border-transparent" />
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
