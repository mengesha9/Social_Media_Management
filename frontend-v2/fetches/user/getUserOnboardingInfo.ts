import { db } from "@/db"
import { usersOnboardingTable } from "@/db/schema/user/user-schema"
import { createClient } from "@/lib/supabase/server"
import { eq } from "drizzle-orm"

export async function getUserOnboardingInfo() {
  try {
    const client = await createClient()
    const { data, error } = await client.auth.getUser()
    if (error || !data.user) {
      return { data: null, error: "Not logged in" }
    }
    const userOnboardingInfo = await db.query.usersOnboardingTable.findFirst({
      where: eq(usersOnboardingTable.userId, data.user.id),
    })
    if (!userOnboardingInfo) {
      return { data: null, error: "User onboarding info not found" }
    }
    return { data: userOnboardingInfo, error: null }
  } catch (error) {
    return { data: null, error: "Error fetching user onboarding info" }
  }
}
