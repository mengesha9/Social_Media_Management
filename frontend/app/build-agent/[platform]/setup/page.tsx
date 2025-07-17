import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound, redirect } from "next/navigation"
import ResearchClient from "@/features/agent-onboarding/research/research-client"

type SetupPageProps = {
  params: Promise<{
    platform: "twitter" | "linkedin"
  }>
  searchParams: Promise<{
    agentId?: string
  }>
}

export default async function AgentSetupPage({ params, searchParams }: SetupPageProps) {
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
    console.error(error)
    notFound()
  }

  if (!user.emailVerified) {
    notFound()
  }

  return <ResearchClient user={user} platform={platform} agentId={agentId} />
}
