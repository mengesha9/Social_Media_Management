import LogsPageClient from "@/features/logs/logs-page-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { redirect } from "next/navigation"

export default async function LogsPage() {
  const { data: user, error } = await getUserInfo({
    withAgents: true,
    withCharacters: true,
  })

  if (error || !user) {
    redirect("/dashboard")
  }

  return (
    <div className="flex flex-grow flex-col gap-3">
      <LogsPageClient user={user} />
    </div>
  )
}
