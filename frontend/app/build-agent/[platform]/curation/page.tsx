import { getUserInfo } from "@/fetches/user/getUserInfo"
import { redirect } from "next/navigation"
import CurationPageClient from "./curation-page-client"

type CurationPageProps = {
  params: Promise<{
    platform: "twitter" | "linkedin"
  }>
}

export default async function CurationPage({ params }: CurationPageProps) {
  const { platform } = await params

  if (platform !== "twitter" && platform !== "linkedin") {
    redirect("/")
  }

  const { data: user, error } = await getUserInfo({ withOnboarding: true })

  if (error || !user) {
    redirect("/auth/sign-in")
  }

  if (!user.onboarding) {
    redirect(`/build-agent/${platform}/setup`)
  }

  return <CurationPageClient user={user} platform={platform} />
}
