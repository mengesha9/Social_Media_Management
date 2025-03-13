import { db } from "@/db"
import { agentsTable, usersOnboardingTable } from "@/db/schema"
import { createClient } from "@/lib/utils/supabase/server"
import { eq } from "drizzle-orm"

export const getUserOnboardSteps = async () => {
  const client = await createClient()
  const user = await client.auth.getUser()
  if (!user.data.user) {
    return null
  }
  const [userAgents, userOnboardSteps] = await Promise.all([
    db.query.agentsTable.findFirst({
      where: eq(agentsTable.userId, user.data.user.id),
    }),
    db.query.usersOnboardingTable.findFirst({
      where: eq(usersOnboardingTable.userId, user.data.user.id),
    }),
  ])
  if (!userOnboardSteps) {
    return null
  }
  if (!userOnboardSteps.hasViewedTemplates) {
    return 2
  }
  if (!userAgents) {
    return 3
  }
  if (!userOnboardSteps.hasMonitoredAgent) {
    return 4
  }
  return null
}
