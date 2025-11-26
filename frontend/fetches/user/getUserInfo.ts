import "server-only"
// Gets complete info of user

import { db, usersTable, eq, userPreferences, InferSelectModel, onboardingTable, agentsTable, credentialsTable, charactersTable } from "@squib/db"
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
    withCharacters?: boolean
    withMetadata?: boolean
  } = {
    withOnboarding: false,
    withCredentials: false,
    withPostFeedbackDisplay: false,
    withPreferences: false,
    withAgents: false,
    withCharacters: false,
    withMetadata: false,
  },
) {
  let client
  try {
    client = await createClient()
  } catch {
    return { data: null, error: "Unable to create client" }
  }

  const { data, error } = await client.auth.getUser()

  if (error || !data.user) {
    return { data: null, error: "Not logged in" }
  }

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, data.user.id),
    with: {
      agents: optionalProperties.withAgents
        ? optionalProperties.withCredentials
          ? {
              with: {
                credentials: true,
              },
            }
          : true
        : undefined,
      onboarding: optionalProperties.withOnboarding ? true : undefined,
      credentials: optionalProperties.withCredentials ? true : undefined,
      postFeedbackDisplay: optionalProperties.withPostFeedbackDisplay ? true : undefined,
      preferences: optionalProperties.withPreferences ? true : undefined,
      characters: optionalProperties.withCharacters ? true : undefined,
      metadata: optionalProperties.withMetadata ? true : undefined,
    },
  })

  if (!user) {
    return { data: null, error: "User not found" }
  }

  let returnedUser: any = {
    ...user,
    supabaseMetadata: data.user.user_metadata as SupabaseUserMetadata,
  }

  if (returnedUser.credentials) {
    returnedUser.credentials = returnedUser.credentials.map((credential: InferSelectModel<typeof credentialsTable>) => {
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

  return { data: returnedUser as any, error: null }
}
``