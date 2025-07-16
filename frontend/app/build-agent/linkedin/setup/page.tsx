import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
import ResearchClient from "@/features/agent-onboarding/twitter/research/research-client"

export default async function LinkedInAgentSetupPage() {
  const { data: user, error } = await getUserInfo({ withOnboarding: true })

  if (error || !user) {
    console.error(error)
    notFound()
  }

  if (!user.emailVerified) {
    notFound()
  }

  return <ResearchClient user={user} platform="linkedin" />
}
