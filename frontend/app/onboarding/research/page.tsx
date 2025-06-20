import ResearchClient from "@/features/agent-onboarding/research/research-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export default async function page() {
  const { data: user, error } = await getUserInfo({ includeOnboarding: true })

  if (error || !user) {
    console.error(error)
    return <div>Error</div>
  }

  return <ResearchClient onboarding={user.onboarding} />
}
