import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound, redirect } from "next/navigation"
import ResearchClient from "@/features/agent-onboarding/twitter/research/research-client"

type SetupPageProps = {
  params: Promise<{
    platform: "twitter" | "linkedin"
  }>
}

export default async function AgentSetupPage({ params }: SetupPageProps) {
  const { platform } = await params

  if (platform !== "twitter" && platform !== "linkedin") {
    redirect("/")
  }

  const { data: user, error } = await getUserInfo({ withOnboarding: true })

  if (error || !user) {
    console.error(error)
    notFound()
  }

  if (!user.emailVerified) {
    notFound()
  }

  return <ResearchClient user={user} platform={platform} />
} 