import { db } from "@/db"
import { usersOnboardingTable } from "@/db/schema/user/user-schema"
import { createClient } from "@/lib/utils/supabase/server"
import { eq } from "drizzle-orm"

export default async function setUserViewedPage(
  page: "hasViewedTemplates" | "hasMonitoredAgent"
) {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error) {
    console.error("Error getting user:", error)
    throw new Error(error.message)
  }
  if (!data.user) {
    console.warn("No user found")
    return
  }

  const userOnboarding = await db.query.usersOnboardingTable.findFirst({
    where: eq(usersOnboardingTable.userId, data.user.id),
  })

  if (!userOnboarding || userOnboarding[page]) {
    return
  }

  await db
    .update(usersOnboardingTable)
    .set({
      [page]: true,
    })
    .where(eq(usersOnboardingTable.userId, data.user.id))
}
