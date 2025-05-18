import { Skeleton } from "@/components/ui/skeleton"
import { OverviewDataViewSkeleton } from "./overview-data-view"
import PageHeader from "@/components/interface/page-header"
import { OverviewAgentListSkeleton } from "./overview-agent-list"
import BuildAgentDropdown from "../navigation/right-side-menu/build-agent-dropdown"

export default function OverviewPageSkeleton() {
  return (
    <div className="flex flex-col">
      <PageHeader>
        Welcome <Skeleton className="h-9 w-36 md:h-7 md:w-32" />
      </PageHeader>
      <div className="flex gap-3">
        <div className="flex flex-grow flex-col gap-3">
          <OverviewDataViewSkeleton />
          <OverviewAgentListSkeleton />
        </div>
        <div className="sticky top-2 flex h-[calc(100vh_-_16px)] w-46 flex-shrink-0 flex-col gap-3 max-md:hidden lg:w-56 xl:w-75">
          <BuildAgentDropdown />
        </div>
      </div>
    </div>
  )
}
