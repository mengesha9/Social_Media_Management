import { agentsTable, db, eq, usersTable } from "@squib/db"

export default async function getUserInfo(
  userId: string,
  optionalProperties: {
    withOnboarding?: boolean
  } = { withOnboarding: false }
) {
  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
      with: {
        onboarding: optionalProperties.withOnboarding ? true : undefined,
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
