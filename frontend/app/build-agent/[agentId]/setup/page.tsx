import ResearchClient from "@/features/agent-onboarding/research/research-client"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agencyInvitesTable, agentsTable, db, eq } from "@squib/db"
import { notFound } from "next/navigation"

type SetupPageProps = {
  params: Promise<{
    agentId: string
  }>
  searchParams: Promise<{
    invite?: string
  }>
}

export default async function AgentSetupPage({ params, searchParams }: SetupPageProps) {
  const { agentId } = await params
  const { invite: inviteToken } = await searchParams

  const userResult = await getUserInfo({
    withOnboarding: true,
  })

  if (!userResult.data || userResult.error) {
    notFound()
  }
  if (!userResult.data.emailVerified) {
    notFound()
  }

  if (inviteToken) {
    const invite = await db.query.agencyInvitesTable.findFirst({
      where: eq(agencyInvitesTable.token, inviteToken),
    })

    if (!invite || invite.status !== "pending" || invite.agentId !== agentId) {
      notFound()
    }

    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
      with: {
        settings: true,
        credentials: true,
        character: true,
        images: true,
        documents: true,
        videos: true,
      },
    })

    if (!agent) {
      notFound()
    }

    return <ResearchClient user={userResult.data} agent={agent} inviteToken={inviteToken} />
  }

  const agentResult = await getAgentInfo(agentId)
  if (!agentResult.data || agentResult.error) {
    notFound()
  }

  return (
    <ResearchClient user={userResult.data} agent={agentResult.data} inviteToken={inviteToken} />
  )
}
