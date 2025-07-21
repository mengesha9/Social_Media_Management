import AgentsPage from "@/features/agents-page/agents-page"
import AgentsPageFullSkeleton from "@/features/agents-page/agents-page-skeleton"
import { Suspense } from "react"

export default function page() {
  return (
    <Suspense fallback={<AgentsPageFullSkeleton />}>
      <AgentsPage />
    </Suspense>
  )
}
