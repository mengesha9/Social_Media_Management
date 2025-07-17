import "server-only"
// Gets complete info of user

import { db, usersTable, eq, userPreferences, InferSelectModel, onboardingTable } from "@squib/db"
import { createClient } from "@/lib/supabase/server"
import { BaseUserInfo } from "@/types/user"

export type SupabaseUserMetadata = {
  sub: string
  email: string
  timezone: string
  full_name: string
  isRegistered: boolean
  email_verified: boolean
  pending_access: number
  phone_verified: boolean
  onboard_complete: boolean
  stripe_customer_id: string
  we_verified_email: boolean
}

// for users that existed before we added this to the db, we will remove this later once all users have preferences
const defaultPreferences = {
  analyticsCardView: ["total_count", "count_with_filters", "approval_count"],
} as InferSelectModel<typeof userPreferences>

const createUserPreferences = async (
  userId: string,
): Promise<InferSelectModel<typeof userPreferences> | undefined> => {
  try {
    const [newPreferences] = await db
      .insert(userPreferences)
      .values({
        ...defaultPreferences,
        userId,
      })
      .returning()
    return newPreferences
  } catch (error) {
    console.error("Error creating user preferences", error)
    return undefined
  }
}

export async function getUserInfo(
  optionalProperties: {
    withOnboarding?: boolean
    withCredentials?: boolean
    withPostFeedbackDisplay?: boolean
    withPreferences?: boolean
    withAgents?: boolean
    withIsDraft?: boolean
    platform?: "twitter" | "linkedin"
  } = {
    withOnboarding: false,
    withCredentials: false,
    withPostFeedbackDisplay: false,
    withPreferences: false,
    withAgents: false,
    withIsDraft: false,
  },
) {
  const client = await createClient()
  const { data, error } = await client.auth.getUser()

  if (error || !data.user) {
    return { data: null, error: "Not logged in" }
  }

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, data.user.id),
    with: {
      agents: optionalProperties.withAgents
        ? {
            with: {
              credentials: true,
            },
          }
        : undefined,
      onboarding: optionalProperties.withOnboarding ? true : undefined,
      credentials: optionalProperties.withCredentials ? true : undefined,
      postFeedbackDisplay: optionalProperties.withPostFeedbackDisplay ? true : undefined,
      preferences: optionalProperties.withPreferences ? true : undefined,
    },
  })

  if (!user) {
    return { data: null, error: "User not found" }
  }

  let returnedUser = {
    ...user,
    supabaseMetadata: data.user.user_metadata as SupabaseUserMetadata,
  }

  if (returnedUser.credentials) {
    returnedUser.credentials = returnedUser.credentials.map((credential) => {
      if (credential.data.client === "twitter") {
        return {
          ...credential,
          data: {
            ...credential.data,
            password: "",
          },
        }
      }
      return credential
    })
  }

  if (!returnedUser.preferences && optionalProperties.withPreferences) {
    const newPreferences = await createUserPreferences(data.user.id)
    if (newPreferences) {
      returnedUser.preferences = newPreferences
    } else {
      returnedUser.preferences = defaultPreferences
    }
  }

  return { data: returnedUser, error: null }
}

// helper func for backward compatibility - returns a single onboarding record
export async function getUserInfoWithSingleOnboarding(platform?: "twitter" | "linkedin"): Promise<{
  data:
    | (BaseUserInfo & {
        onboarding: InferSelectModel<typeof onboardingTable> | null
        supabaseMetadata: SupabaseUserMetadata
      })
    | null
  error: string | null
}> {
  const result = await getUserInfo({ withOnboarding: true, platform })

  if (result.error || !result.data) {
    return { data: null, error: result.error }
  }

  // Handle multiple onboarding records
  let selectedOnboarding: InferSelectModel<typeof onboardingTable> | null = null

  if (result.data.onboarding && result.data.onboarding.length > 0) {
    if (platform) {
      // Find onboarding for specific platform
      selectedOnboarding =
        result.data.onboarding.find((onboarding) => onboarding.platform === platform) ||
        result.data.onboarding[0]
    } else {
      // Return first onboarding if no platform specified
      selectedOnboarding = result.data.onboarding[0]
    }
  }

  return {
    data: {
      ...result.data,
      onboarding: selectedOnboarding,
    },
    error: null,
  }
}
