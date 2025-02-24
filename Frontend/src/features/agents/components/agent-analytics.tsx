import AgentActivity from "@/components/agents/analytics/agent-activity"
import AgentAnalyticsHeader from "@/components/agents/analytics/event-components/agent-analytics-header"
import MetricsCharts, {
  MetricsChartsSkeleton,
} from "@/components/agents/analytics/metrics-components/metrics-charts"
import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import { ArrowLeftIcon } from "@heroicons/react/24/outline"
import Link from "next/link"
import { Suspense } from "react"

const AgentAnalytics = ({ id }: { id: string }) => {
  return (
    <PageLayout gap="md" paddingTop="lg" paddingBottom="sm">
      <SectionLayout flexDirection="column">
        <Link
          className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700"
          href="/dashboard/ai-agents"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          Back
        </Link>
        <AgentAnalyticsHeader />
        <Suspense fallback={<MetricsChartsSkeleton />}>
          <MetricsCharts id={id} />
        </Suspense>
      </SectionLayout>
      {/* <AgentTrafficChart /> */}
      <AgentActivity />
    </PageLayout>
  )
}

export default AgentAnalytics
