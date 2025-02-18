import { OverviewData } from "@/app/dashboard/overview/page"
import CardBackground from "@/components/interface/card/card-background"
import EmptyAgents from "@/components/interface/empty/empty-agents"
import SectionLayout from "@/components/layout/section-layout"
import EmailVerifyAlert from "./email-verify-alert"
import GridLayout from "@/components/layout/grid/grid-layout"
import GridSection from "@/components/layout/grid/grid-section"
import StandardHeader from "@/components/interface/header/standard-header"
import CardGraph from "@/components/interface/card/analytics/card-graph"
import CardTrend from "@/components/interface/card/analytics/card-trend"
import AgentCard from "@/components/interface/card/agent/agent-card"
import PlanUpgrade from "@/features/profile/components/plan-upgrade"
import { Agent } from "@/lib/types/dbFetches"
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"

interface AgentsOverviewProps {
  agents: Agent[]
  totalCount: number
}

const AgentsOverview = ({ agents, totalCount }: AgentsOverviewProps) => {
  const data: OverviewData | null =
    agents.length > 0
      ? {
          deploymentData: {
            totalAgents: 12,
            percentageChange: 40,
          },
          interactionData: {
            totalInteractions: 14000,
            percentageChange: 12,
          },
          reliabilityData: {
            uptime: 95,
            percentageChange: -2,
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
      <GridLayout columns={4} fullScreen>
        <GridSection columns={3} gap="sm" paddingTop="none">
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
              <SectionLayout
                flexDirection="row"
                gap="sm"
                horizontalPadding="none"
              >
                <CardTrend
                  title="Total interactions"
                  value={0}
                  valueType="count"
                  trend={data?.interactionData.percentageChange || 0}
                />
                <CardTrend
                  title="Uptime and reliability"
                  value={95}
                  valueType="percentage"
                  trend={data?.reliabilityData.percentageChange || 0}
                />
              </SectionLayout>
            </SectionLayout>
          </CardBackground>

          {agents && agents.length > 0 && (
            <CardBackground className="mx-4 mt-4">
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
        </GridSection>
        <GridSection
          columns={1}
          gap="sm"
          paddingTop="none"
          className="mr-4"
          fullHeight
        >
          <PlanUpgrade className="h-full" />
        </GridSection>
      </GridLayout>
    </>
  )
}

export default AgentsOverview
