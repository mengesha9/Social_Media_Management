import BuildAgentDropdown from "@/features/navigation/right-side-menu/build-agent-dropdown"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, eq, onboardingTable } from "@squib/db"
import { redirect } from "next/navigation"
import CurationPageClient from "./curation-page-client"

type CurationPageProps = {
  params: Promise<{
    agentId: string
  }>
  searchParams: Promise<{
    invite?: string
  }>
}

export default async function CurationPage({ params, searchParams }: CurationPageProps) {
  const { agentId } = await params
  const { invite: inviteToken } = await searchParams

  const [{ data: user, error }, onboarding] = await Promise.all([
    getUserInfo({ withAgents: true }),
    db.query.onboardingTable.findFirst({
      where: eq(onboardingTable.agentId, agentId),
    }),
  ])

  if (error || !user) {
    redirect("/accounts/sign-in")
  }

  if (!onboarding) {
    redirect(`/build-agent/${agentId}/setup`)
  }

  return (
    <CurationPageClient user={user} onboarding={onboarding} inviteToken={inviteToken}>
      <BuildAgentDropdown />
    </CurationPageClient>
  )
}
