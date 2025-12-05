import KnowledgePageClient from "@/features/knowledge/knowledge-page-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { redirect } from "next/navigation"

export default async function KnowledgePage() {
  const { data: user, error } = await getUserInfo({
    withAgents: true,
    withCharacters: true,
  })

  if (error || !user) {
    redirect("/dashboard")
  }

  return (
    <div className="flex flex-grow flex-col gap-3">
      <KnowledgePageClient user={user} />
    </div>
  )
}
