import { db } from "@/db"
import { usersOnboardingTable } from "@/db/schema/user/user-schema"
import { eq, InferSelectModel } from "drizzle-orm"
import { getUserInfo } from "../user/getUserInfo"

export async function getUserOnboardingInfo() {
  try {
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return { data: null, error: "Not logged in" }
    }
    let userOnboardingInfo = (await db.query.usersOnboardingTable.findFirst({
      where: eq(usersOnboardingTable.userId, data.id),
    })) as InferSelectModel<typeof usersOnboardingTable> & {
      hasVerifiedEmail: boolean
    }
    if (!userOnboardingInfo) {
      return { data: null, error: "User onboarding info not found" }
    }
    userOnboardingInfo.hasVerifiedEmail = data.emailVerified
    return { data: userOnboardingInfo, error: null }
  } catch (error) {
    return { data: null, error: "Error fetching user onboarding info" }
  }
}
