import { Skeleton } from "@/components/ui/skeleton"

export function CredentialsSettingsSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Skeleton className="h-10 w-full" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>

      {/* Alert skeleton */}
      <div className="rounded-lg border border-dashed bg-muted/20 p-4">
        <div className="flex gap-3">
          <Skeleton className="h-4 w-4 rounded-full flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <Skeleton className="h-4 w-full max-w-lg" />
          </div>
        </div>
      </div>

      {/* Platform Cards */}
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-lg border bg-card p-4 sm:p-6"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              {/* Platform Info */}
              <div className="flex items-start gap-3 sm:items-center sm:gap-4">
                <Skeleton className="h-10 w-10 rounded-lg flex-shrink-0 sm:h-12 sm:w-12" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
                    <Skeleton className="h-6 w-24" />
                    <Skeleton className="h-5 w-12" />
                  </div>
                  <div className="mt-1 space-y-1 sm:space-y-0">
                    <div className="flex items-center">
                      <Skeleton className="h-4 w-32" />
                    </div>
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
                      <Skeleton className="h-3 w-40" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-row">
                {/* Agent Selector */}
                <div className="min-w-0 sm:min-w-[140px]">
                  <Skeleton className="h-9 w-full sm:w-36" />
                </div>

                {/* Start/Stop Button */}
                <div className="min-w-0 sm:min-w-[100px]">
                  <Skeleton className="h-9 w-full sm:w-24" />
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-end gap-1 sm:justify-start">
                  <Skeleton className="h-8 w-8" />
                  <Skeleton className="h-8 w-8" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}