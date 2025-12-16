"use client"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import AnalyticsProvider from "@/features/NEW_analytics/analytics-provider"
import AgentTraining from "@/features/NEW_analytics/body/training/agent-training"
import { AgentInfo } from "@/types/agent"
import { toast } from "@/utils/toast"
import { useEffect, useState } from "react"

interface KnowledgeStandaloneProps {
  agentId: string
  userId: string
  userPlan?: "free" | "trial" | "standard" | "pro"
  userCharacters: any[]
}

export default function KnowledgeStandalone({
  agentId,
  userId,
  userPlan = "free",
  userCharacters,
}: KnowledgeStandaloneProps) {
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
          description: "Failed to load agent knowledge data",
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
        <span className="text-muted-foreground">Loading knowledge base...</span>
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
    plan: userPlan, // Pass the actual user plan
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
          withVideos: true // ← This was missing from the type assertion
          withBucket: true
        }>
      }
      initialCharacters={agentCharacters}
      chartData={chartData}
    >
      <AgentTraining />
    </AnalyticsProvider>
  )
}
