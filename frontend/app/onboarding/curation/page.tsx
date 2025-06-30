import GenerationCheckClient from "@/features/agent-onboarding/curation/generating/generation-check-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound, redirect } from "next/navigation"

export default async function page() {
  const { data, error } = await getUserInfo({ withOnboarding: true })

  if (error || !data) {
    console.error(error)
    return <div>Error</div>
  }
  if (!data.onboarding) {
    notFound()
  }

  if (data.onboarding.generationStatus === "refining") {
    redirect("/onboarding/curation/feedback")
  }

  // if (data.onboarding.generationStatus === "completed") {
  //   redirect("/onboarding/curation/feedback")
  // }

  if (data.onboarding.generationStatus === "failed") {
    return <div>Generation failed</div>
  }

  return <GenerationCheckClient user={data} />
}
