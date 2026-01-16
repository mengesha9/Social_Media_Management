"use client"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import AnalyticsProvider from "@/features/NEW_analytics/analytics-provider"
import AgentTraining from "@/features/NEW_analytics/body/training/agent-training"
import { trpc } from "@/lib/trpc/react"
import { AgentInfo } from "@/types/agent"
import { toast } from "@/utils/toast"
import { useEffect } from "react"

interface KnowledgeStandaloneProps {
  agentId: string
  userId: string
  userPlan?: "free" | "trial" | "standard" | "pro"
  userCharacters: any[]
  userAgencyRole?: "owner" | "admin" | "member" | "viewer" | null
}

export default function KnowledgeStandalone({
  agentId,
  userId,
  userPlan = "free",
  userCharacters,
  userAgencyRole,
}: KnowledgeStandaloneProps) {
  // TypeScript type inference issue - trpc.agent is incorrectly inferred as error type
  // This is a known issue with tRPC type inference in some contexts
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const {
    data: knowledgeData,
    isLoading: isLoadingKnowledge,
    error: knowledgeError,
  } = (trpc as any).agent.getKnowledgeData.useQuery(
    { agentId },
    {
      enabled: !!agentId,
      retry: false,
      refetchInterval: (query: any) => {
        // Poll every 5s if any documents are still processing
        const docs = query.state.data?.agentData?.documents || []
        const hasProcessing = docs.some((d: any) => !d.isParsed && !d.parseError)
        return hasProcessing ? 5000 : false
      },
    },
  )

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const {
    data: chartDataResponse,
    isLoading: isLoadingChart,
    error: chartError,
  } = (trpc as any).agent.getChartData.useQuery(
    { agentId },
    {
      enabled: !!agentId,
      retry: false,
    },
  )

  const isLoading = isLoadingKnowledge || isLoadingChart
  const agentData = knowledgeData?.agentData
  const chartData = chartDataResponse?.data || []

  // Show error toast only once when error occurs
  useEffect(() => {
    if (knowledgeError) {
      const errorMessage =
        knowledgeError.message === "Access denied"
          ? "You do not have permission to view this agent's knowledge"
          : knowledgeError.message || "Failed to load agent knowledge data"
      toast({
        title: "Error loading agent",
        description: errorMessage,
        variant: "destructive",
      })
    }
    if (chartError && !knowledgeError) {
      // Only show chart error if knowledge data loaded successfully
      console.warn("Failed to load chart data:", chartError)
    }
  }, [knowledgeError, chartError])

  if (isLoading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4">
        <AnimatedLogoOutline className="h-20 w-20" strokeWidth="8px" />
        <span className="text-muted-foreground">Loading knowledge base...</span>
      </div>
    )
  }

  if (knowledgeError) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4">
        <p className="text-destructive font-medium">
          {knowledgeError.message === "Access denied"
            ? "Access Denied"
            : "Failed to load agent data"}
        </p>
        <p className="text-muted-foreground max-w-md text-center text-sm">
          {knowledgeError.message === "Access denied"
            ? "You do not have permission to view this agent's knowledge base."
            : knowledgeError.message ||
              "An error occurred while loading the knowledge base. Please try again."}
        </p>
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
