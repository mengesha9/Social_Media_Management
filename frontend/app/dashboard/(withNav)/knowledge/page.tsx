import KnowledgePageClient from "@/features/knowledge/knowledge-page-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agencyBucketsTable, bucketToUsersTable, db, eq } from "@squib/db"
import { redirect } from "next/navigation"

export default async function KnowledgePage() {
  const { data: user, error } = await getUserInfo({
    withAgents: true,
    withCharacters: true,
    withAgencyRole: true,
  })

  if (error || !user) {
    redirect("/dashboard")
  }

  // For users not in agencies, use their agents as-is
  let accessibleAgents = user.agents || []

  // For users in agencies, fetch additional agents based on role
  if (user.agencyId && user.agencyRole) {
    const userRole = user.agencyRole.role
    let agencyAgents: typeof accessibleAgents = []

    if (userRole === "owner") {
      // Owners can see all agents in their agency
      const buckets = await db.query.agencyBucketsTable.findMany({
        where: eq(agencyBucketsTable.agencyId, user.agencyId),
        with: {
          agents: true,
        },
      })
      agencyAgents = buckets.flatMap((bucket) => bucket.agents)
    } else {
      // Admin/Member/Viewer can only see agents from buckets they're in
      const userBuckets = await db.query.bucketToUsersTable.findMany({
        where: eq(bucketToUsersTable.userId, user.id),
        with: {
          bucket: {
            with: {
              agents: true,
            },
          },
        },
      })
      agencyAgents = userBuckets.flatMap((bucket) => bucket.bucket.agents)
    }

    // Combine user's own agents with agency agents and deduplicate
    const agentIds = new Set(accessibleAgents.map((a) => a.id))
    const uniqueAgencyAgents = agencyAgents.filter((a) => !agentIds.has(a.id))
    accessibleAgents = [...accessibleAgents, ...uniqueAgencyAgents]
  }

  // Update user object with filtered agents
  const userWithFilteredAgents = {
    ...user,
    agents: accessibleAgents,
  }

  return (
    <div className="flex flex-grow flex-col gap-3">
      <KnowledgePageClient user={userWithFilteredAgents} />
    </div>
  )
}
