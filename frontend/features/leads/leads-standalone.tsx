"use client"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import AnalyticsProvider from "@/features/NEW_analytics/analytics-provider"
import AgentLeads from "@/features/NEW_analytics/body/leads/agent-leads"
import { AgentInfo } from "@/types/agent"
import { toast } from "@/utils/toast"
import { useEffect, useState } from "react"

interface LeadsStandaloneProps {
  agentId: string
  userId: string
  userCharacters: any[]
  searchQuery?: string
  userAgencyRole?: "owner" | "admin" | "member" | "viewer" | null
}

export default function LeadsStandalone({
  agentId,
  userId,
  userCharacters,
  searchQuery = "",
  userAgencyRole,
}: LeadsStandaloneProps) {
  const [agentData, setAgentData] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [chartData, setChartData] = useState<any[]>([])

  useEffect(() => {
    const fetchAgentData = async () => {
      try {
        setIsLoading(true)
        const [knowledgeResponse, chartResponse] = await Promise.all([
          fetch(`/api/agent/${agentId}/knowledge-data`).then((res) => res.json()),
          fetch(`/api/agent/${agentId}/chart-data`).then((res) =>
            res.ok ? res.json() : { data: [] },
          ),
        ])

        if (knowledgeResponse.error) {
          throw new Error(knowledgeResponse.error)
        }

        setAgentData(knowledgeResponse.agentData)
        setChartData(chartResponse.data || [])
      } catch (error) {
        console.error("Error fetching agent data:", error)
        toast({
          title: "Error loading agent",
          description: "Failed to load agent leads data",
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
      }
    }

    if (agentId) {
      fetchAgentData()
    }
  }, [agentId])

  if (isLoading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4">
        <AnimatedLogoOutline className="h-20 w-20" strokeWidth="8px" />
        <span className="text-muted-foreground">Loading leads...</span>
      </div>
    )
  }

  if (!agentData) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <p className="text-muted-foreground">Failed to load agent data</p>
      </div>
    )
  }

  // Filter characters for this agent
  const agentCharacters = userCharacters.filter((char) => char.agentId === agentId)

  // Create user object for the provider
  const userInfo = {
    id: userId,
    preferences: { analyticsCardView: ["total_count", "count_with_filters", "approval_count"] },
    credentials: [],
    characters: userCharacters,
    agents: [],
    plan: "pro", // Default to pro to enable all features
    agencyRole: userAgencyRole ? { role: userAgencyRole } : null,
  }

  return (
    <AnalyticsProvider
      userInfo={userInfo as any}
      agentInfo={
        agentData as AgentInfo<{
          withSettings: true
          withCredentials: true
          withLogs: true
          withCharacter: true
          withImages: true
          withDocuments: true
          withVideos: true // ← Add this
          withBucket: true
        }>
      }
      initialCharacters={agentCharacters}
      chartData={chartData}
    >
      <div className="p-2 sm:p-4">
        <AgentLeads searchQuery={searchQuery} />
      </div>
    </AnalyticsProvider>
  )
}
