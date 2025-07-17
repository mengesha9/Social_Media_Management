import { getUserInfo } from "@/fetches/user/getUserInfo"
import { redirect } from "next/navigation"
import CurationPageClient from "./curation-page-client"

type CurationPageProps = {
  params: Promise<{
    platform: "twitter" | "linkedin"
  }>
  searchParams: Promise<{
    agentId?: string
  }>
}

export default async function CurationPage({ params, searchParams }: CurationPageProps) {
  const { platform } = await params
  const { agentId } = await searchParams

  if (platform !== "twitter" && platform !== "linkedin") {
    redirect("/")
  }

  const { data: user, error } = await getUserInfo({
    withOnboarding: true,
    platform: platform,
  })

  if (error || !user) {
    redirect("/auth/sign-in")
  }

  // If agentId is provided, find the specific onboarding record for that agent
  // If no agentId, find any onboarding record for the platform (backward compatibility)
  const onboarding =
    user.onboarding && Array.isArray(user.onboarding)
      ? agentId
        ? user.onboarding.find((o) => o.agentId === agentId)
        : user.onboarding.find((o) => o.platform === platform)
      : user.onboarding

  if (!onboarding) {
    redirect(`/build-agent/${platform}/setup${agentId ? `?agentId=${agentId}` : ""}`)
  }

  return <CurationPageClient user={user} platform={platform} agentId={agentId} />
}
