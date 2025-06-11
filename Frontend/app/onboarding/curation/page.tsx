import CurationClient from "@/features/agent-onboarding/curation/curation-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"

export default async function page() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    console.error(error)
    return <div>User error: {error}</div>
  }
  if (user.metadata.pending_access !== 2) {
    return notFound()
  }

  return <CurationClient />
}
