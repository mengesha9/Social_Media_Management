import CurationClient from "@/features/agent-onboarding/curation/curation-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export default async function page() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    console.error(error)
    return <div>Error</div>
  }

  return <CurationClient user={user} />
}
