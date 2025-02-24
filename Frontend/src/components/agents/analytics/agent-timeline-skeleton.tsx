import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import { ArrowLeftIcon } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"

const AgentTimelineLoadingSkeleton = () => {
  return (
    <PageLayout gap="md" paddingTop="lg" paddingBottom="sm">
      <SectionLayout flexDirection="column">
        <p className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700">
          <ArrowLeftIcon className="w-4 h-4" />
          Back
        </p>
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-2">
            <div className="w-48 h-8 bg-gray-200 rounded-full" />
            <div className="w-16 h-5 bg-gray-200 rounded-full" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 rounded-md w-24 bg-gray-200" />
            <div className="h-9 rounded-md w-32 bg-gray-200" />
          </div>
        </div>
        {/* this used to be an import from MetricsChartsSkeleton */}
        <div className="grid grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="bg-gray-50 border border-gray-200 rounded-lg"
            >
              <div className="px-4 py-2">
                <Skeleton className="h-6 w-24"></Skeleton>
              </div>
              <div className="bg-background relative h-40 rounded-lg border-t border-gray-200 px-4 py-3">
                <div className="flex ems-center gap-2">
                  <Skeleton className="h-9 w-24"></Skeleton>
                  <Skeleton className="h-5 w-24"></Skeleton>
                </div>
              </div>
            </div>
          ))}
        </div>
      </SectionLayout>
      {/* <AgentTrafficChart /> */}
      <SectionLayout flexDirection="column">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-semibold">Activity</h2>
          <div className="flex items-center gap-2"></div>
        </div>

        <div className="flex flex-col border rounded-xl p-4">
          {/* <div className="h-px bg-border -mx-4" /> */}
          <div className="flex gap-12 p-4 relative">
            <div className="flex-grow">
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-24 bg-gray-200 rounded-md animate-pulse" />
                    <div className="h-0.5 rounded-full bg-border w-full" />
                  </div>
                  {/* Post skeleton */}
                  <div className="flex gap-2">
                    <div className="flex flex-col gap-2 flex-shrink-0 items-center">
                      <div className="w-14 h-14 rounded-full bg-gray-200 animate-pulse" />
                      <div className="h-1/2 w-0.5 bg-border rounded-full" />
                    </div>
                    <div className="flex flex-col gap-2 w-full">
                      <div className="w-20 h-4 bg-gray-200 rounded animate-pulse" />
                      <div className="w-48 h-5 bg-gray-200 rounded animate-pulse" />
                      <div className="w-full h-20 bg-gray-200 rounded-tl-none rounded-xl animate-pulse" />
                      <div className="flex gap-2">
                        <div className="w-20 h-9 bg-gray-200 rounded animate-pulse" />
                        <div className="w-20 h-9 bg-gray-200 rounded animate-pulse" />
                      </div>
                    </div>
                  </div>
                  {/* Reply request skeleton */}
                  <div className="flex gap-2">
                    <div className="flex flex-col gap-2 flex-shrink-0 items-center">
                      <div className="w-14 h-14 rounded-full bg-gray-200 animate-pulse" />
                      <div className="h-1/2 w-0.5 bg-border rounded-full" />
                    </div>
                    <div className="flex flex-col gap-2 w-full">
                      <div className="w-20 h-4 bg-gray-200 rounded animate-pulse" />
                      <div className="w-56 h-5 bg-gray-200 rounded animate-pulse" />
                      <div className="w-full h-16 bg-gray-200 rounded-tl-none rounded-xl animate-pulse" />
                      <div className="flex gap-2">
                        <div className="w-20 h-9 bg-gray-200 rounded animate-pulse" />
                        <div className="w-20 h-9 bg-gray-200 rounded animate-pulse" />
                      </div>
                    </div>
                  </div>
                  {/* Reaction skeleton */}
                  <div className="flex gap-2">
                    <div className="flex flex-col gap-2 flex-shrink-0 items-center">
                      <div className="w-14 h-14 rounded-full bg-gray-200 animate-pulse" />
                      <div className="h-1/2 w-0.5 bg-border rounded-full" />
                    </div>
                    <div className="flex flex-col gap-2 w-full">
                      <div className="w-20 h-4 bg-gray-200 rounded animate-pulse" />
                      <div className="w-64 h-5 bg-gray-200 rounded animate-pulse" />
                      <div className="w-full h-12 bg-gray-200 rounded-tl-none rounded-xl animate-pulse" />
                      <div className="flex gap-2">
                        <div className="w-20 h-9 bg-gray-200 rounded animate-pulse" />
                        <div className="w-20 h-9 bg-gray-200 rounded animate-pulse" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4 flex-shrink-0 h-fit sticky top-8 w-[450px]">
              <Skeleton className="h-10 w-full" />
              <div className="flex gap-2">
                <Skeleton className="h-10 flex-grow" />
                <Skeleton className="h-10 flex-grow" />
                <Skeleton className="h-10 flex-grow" />
                <Skeleton className="h-10 flex-grow" />
              </div>
            </div>
          </div>
        </div>
      </SectionLayout>
    </PageLayout>
  )
}

export default AgentTimelineLoadingSkeleton
