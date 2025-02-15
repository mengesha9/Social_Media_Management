import AgentCard from "@/components/interface/card/agent/agent-card"
import Card from "@/components/interface/card/card"
import GridLayout from "@/components/layout/grid/grid-layout"
import SectionLayout from "@/components/layout/section-layout"
import { Skeleton } from "@/components/ui/skeleton"

export const AllAgentsSkeleton = () => {
  return (
    <>
      <SectionLayout>
        <GridLayout columns={3} gap="md">
          {Array.from({ length: 3 }, (_, index) => (
            <AgentCardSkeleton key={`agent-${index + 1}`} />
          ))}
        </GridLayout>
      </SectionLayout>
    </>
  )
}
const AgentCardSkeleton = () => {
  return (
    <Card
      theme="light"
      type="label"
      labelContent={<Skeleton className="h-5 w-24 rounded-full" />}
    >
      <Skeleton className="h-12 w-12 rounded-full" />
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-48 rounded-full" />
        </div>
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-8 w-32 rounded-md" />
        <Skeleton className="h-8 w-32 rounded-md" />
      </div>
    </Card>
  )
}
