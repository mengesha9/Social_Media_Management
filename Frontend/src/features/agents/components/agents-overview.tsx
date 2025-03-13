import { OverviewData } from "@/app/dashboard/overview/page"
import CardBackground from "@/components/interface/card/card-background"
import EmptyAgents from "@/components/interface/empty/empty-agents"
import SectionLayout from "@/components/layout/section-layout"
import StandardHeader from "@/components/interface/header/standard-header"
import CardGraph from "@/components/interface/card/analytics/card-graph"
import CardTrend from "@/components/interface/card/analytics/card-trend"
import AgentCard from "@/components/interface/card/agent/agent-card"
import { Agent } from "@/lib/types/dbFetches"
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"

interface AgentsOverviewProps {
  agents: Agent[]
  totalCount: number
  totalInteractions?: number
  interactionPercentageChange?: number
  agentPercentageChange?: number
  reliabilityPercentageChange?: number
  currentReliability?: number
}

const AgentsOverview = ({
  agents,
  totalCount,
  totalInteractions = 0,
  interactionPercentageChange = 0,
  agentPercentageChange = 0,
  reliabilityPercentageChange = 0,
  currentReliability = 95,
}: AgentsOverviewProps) => {
  // Create data object with actual values
  const data: OverviewData | null =
    agents.length > 0
      ? {
          deploymentData: {
            totalAgents: totalCount,
            percentageChange: agentPercentageChange,
          },
          interactionData: {
            totalInteractions: totalInteractions,
            percentageChange: interactionPercentageChange,
          },
          reliabilityData: {
            uptime: currentReliability,
            percentageChange: reliabilityPercentageChange,
          },
        }
      : null
  if (data === null) {
    return (
      <>
        <SectionLayout flexDirection="column" gap="sm">
          <CardBackground className="h-[400px] flex items-center justify-center">
            <EmptyAgents paddingTop="none" />
          </CardBackground>
        </SectionLayout>
      </>
    )
  }

  return (
    <>
      <CardBackground className="mx-4">
        <SectionLayout
          flexDirection="column"
          paddingTop="sm"
          paddingBottom="sm"
        >
          <StandardHeader title="Overview" />
          <CardGraph
            title="Total agents deployed"
            value={data?.deploymentData.totalAgents || 0}
            trend={data?.deploymentData.percentageChange || 0}
          />
          <SectionLayout flexDirection="row" gap="sm" horizontalPadding="none">
            <CardTrend
              title="Total interactions"
              value={totalInteractions}
              valueType="count"
              trend={data?.interactionData.percentageChange || 0}
            />
            <CardTrend
              title="Uptime and reliability"
              value={data?.reliabilityData.uptime || 95}
              valueType="percentage"
              trend={data?.reliabilityData.percentageChange || 0}
            />
          </SectionLayout>
        </SectionLayout>
      </CardBackground>

      {agents && agents.length > 0 && (
        <CardBackground className="mx-4">
          <SectionLayout
            flexDirection="column"
            paddingTop="sm"
            paddingBottom="sm"
          >
            <StandardHeader title="Your Agents" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {agents.map((agent) => (
                <AgentCard key={agent.id} agent={agent} />
              ))}
            </div>
            <div className="flex flex-col items-center gap-2">
              {totalCount > 6 && (
                <>
                  <Link
                    href="/dashboard/ai-agents"
                    className={buttonVariants({
                      variant: "outline",
                      size: "lg",
                    })}
                  >
                    View all agents
                  </Link>

                  <p className="text-xs text-muted-foreground">
                    Showing 6 of {totalCount} agents
                  </p>
                </>
              )}
            </div>
          </SectionLayout>
        </CardBackground>
      )}
    </>
  )
}

export default AgentsOverview
