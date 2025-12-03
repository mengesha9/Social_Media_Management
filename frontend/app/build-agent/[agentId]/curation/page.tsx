import BuildAgentDropdown from "@/features/navigation/right-side-menu/build-agent-dropdown"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, eq, onboardingTable } from "@squib/db"
import { redirect } from "next/navigation"
import CurationPageClient from "./curation-page-client"

type CurationPageProps = {
  params: Promise<{
    agentId: string
  }>
}

export default async function CurationPage({ params }: CurationPageProps) {
  const { agentId } = await params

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
    <CurationPageClient user={user} onboarding={onboarding}>
      <BuildAgentDropdown />
    </CurationPageClient>
  )
}
