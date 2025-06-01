import ResearchClient from "@/features/agent-onboarding/research/research-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { ensureBusiness } from "@/mutations/business/ensureBusiness"
import { businessesTable, processTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"

export default async function page() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    console.error(error)
    return <div>Error</div>
  }

  const {
    data,
    error: businessError,
  } = await ensureBusiness({
    business: user.business as InferSelectModel<typeof businessesTable>,
    process: user.onboardingProcess as InferSelectModel<typeof processTable>,
  })

  if (businessError || !data) {
    console.error(businessError)
    return <div>Error</div>
  }

  const { business: businessData, process: processData } = data

  return (
    <ResearchClient
      user={{
        ...user,
        business: businessData,
        onboardingProcess: processData,
      }}
    />
  )
}
