import CurationClient from "@/features/agent-onboarding/curation/curation-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export default async function page() {
  const [{ data: user, error }] = await Promise.all([getUserInfo()])

  if (error || !user) {
    console.error(error)
    return <div>User error: {error}</div>
  }

  return <CurationClient user={user} />
}
