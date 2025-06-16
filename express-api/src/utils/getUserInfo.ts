import { db, eq, usersTable } from "@squib/db"

export default async function getUserInfo(userId: string) {
  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
      with: {
        business: true,
        onboardingProcess: true,
      },
    })
    if (!user) {
      return {
        data: null,
        error: "User not found",
      }
    }

    return {
      data: user,
      error: null,
    }
  } catch (error) {
    console.error("Error getting user info:", error)
    return {
      data: null,
      error: "Error getting user info",
    }
  }
}
