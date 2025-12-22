import ResearchClient from "@/features/agent-onboarding/research/research-client"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { validateAgencyInvite } from "@/mutations/agency/validateAgencyInvite"
import createNewAgent from "@/mutations/agent/createNewAgent"
import { agencyInvitesTable, db, eq } from "@squib/db"
import { notFound } from "next/navigation"

type SetupPageProps = {
  searchParams: Promise<{
    invite?: string
    platform?: "twitter" | "linkedin" | "reddit"
  }>
}

export default async function AgentSetupPageWithoutAgentId({ searchParams }: SetupPageProps) {
  const params = await searchParams
  const inviteToken = params.invite
  const platform = params.platform

  if (!inviteToken || !platform) {
    notFound()
  }

  const { data: invite, error: inviteError } = await validateAgencyInvite(inviteToken)
  if (inviteError || !invite) {
    notFound()
  }

  if (invite.platform !== platform) {
    notFound()
  }

  const userResult = await getUserInfo({
    withOnboarding: true,
  })

  if (!userResult.data || userResult.error) {
    notFound()
  }

  if (!userResult.data.emailVerified) {
    notFound()
  }

  let agentId = invite.agentId

  if (!agentId) {
    const agentResult = await createNewAgent(platform, "agency", invite.agencyBucketId)
    if (agentResult.error || !agentResult.data) {
      notFound()
    }
    agentId = agentResult.data.id

    await db.update(agencyInvitesTable).set({ agentId }).where(eq(agencyInvitesTable.id, invite.id))
  }

  const agentResult = await getAgentInfo(agentId)
  if (!agentResult.data || agentResult.error) {
    notFound()
  }

  return (
    <ResearchClient user={userResult.data} agent={agentResult.data} inviteToken={inviteToken} />
  )
}
