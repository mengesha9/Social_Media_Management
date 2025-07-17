import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound, redirect } from "next/navigation"
import ResearchClient from "@/features/agent-onboarding/research/research-client"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"

type SetupPageProps = {
  params: Promise<{
    agentId: string
  }>
}

export default async function AgentSetupPage({ params }: SetupPageProps) {
  const { agentId } = await params

  const [agentResult, userResult] = await Promise.all([
    getAgentInfo(agentId),
    // We'll get platform from agent after fetching, so pass a dummy value for now
    getUserInfo({
      withOnboarding: true,
    }),
  ])
  if (!agentResult.data || agentResult.error) {
    notFound()
  }
  if (!userResult.data || userResult.error) {
    notFound()
  }
  if (!userResult.data.emailVerified) {
    notFound()
  }

  return <ResearchClient user={userResult.data} agent={agentResult.data} />
}
