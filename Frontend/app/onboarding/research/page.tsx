import ResearchClient from "@/features/agent-onboarding/research/research-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { ensureBusiness } from "@/mutations/business/ensureBusiness"
import { businessesTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"

export default async function page() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    console.error(error)
    return <div>Error</div>
  }

  const { data: business } = await ensureBusiness()

  if (!business) {
    return <div>Error</div>
  }

  return (
    <ResearchClient
      user={user}
      business={business as InferSelectModel<typeof businessesTable>}
    />
  )
}
