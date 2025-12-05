import LeadsPageClient from "@/features/leads/leads-page-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { redirect } from "next/navigation"

export const dynamic = "force-dynamic"

export default async function LeadsPage() {
  const { data: user, error } = await getUserInfo({
    withAgents: true,
    withCharacters: true,
  })

  if (error || !user) {
    redirect("/dashboard")
  }

  return (
    <div className="flex flex-grow flex-col gap-3">
      <LeadsPageClient user={user} />
    </div>
  )
}
