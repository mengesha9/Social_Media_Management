import { agentsTable, db, eq, usersTable } from "@squib/db"

export default async function getUserInfo(
  userId: string,
  optionalProperties: {
    withOnboarding?: boolean
    platform?: "twitter" | "linkedin"
  } = { withOnboarding: false },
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

    // If onboarding is requested and platform is specified, filter to get the specific onboarding
    if (optionalProperties.withOnboarding && optionalProperties.platform && user.onboarding) {
      const platformOnboarding = user.onboarding.find(
        (onboarding) => onboarding.platform === optionalProperties.platform,
      )

      // For backward compatibility, return the first onboarding if no platform-specific one is found
      const selectedOnboarding = platformOnboarding || user.onboarding[0] || null

      return {
        data: {
          ...user,
          onboarding: selectedOnboarding,
        },
        error: null,
      }
    }

    // For backward compatibility, if no platform is specified, return the first onboarding
    if (optionalProperties.withOnboarding && user.onboarding) {
      return {
        data: {
          ...user,
          onboarding: user.onboarding[0] || null,
        },
        error: null,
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
