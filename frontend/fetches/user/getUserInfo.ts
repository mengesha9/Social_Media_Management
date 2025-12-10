import "server-only"
// Gets complete info of user

// TODO: This file has become a mess of ai generated shit, need to clean it up as its important this is good.

import { createClient } from "@/lib/supabase/server"
import {
  agencyJoinRequestsTable,
  agencyTable,
  agentsTable,
  charactersTable,
  credentialsTable,
  db,
  eq,
  InferSelectModel,
  onboardingTable,
  postFeedbackDisplayTable,
  userMetadataTable,
  userPreferences,
  usersTable,
} from "@squib/db"
import { agencyUserRolesTable } from "@squib/db/dist/schema/agency/agency-schema"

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
  is_agency: boolean
  agency_id: string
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
  } catch {
    return undefined
  }
}

// Base user type from the users table
type BaseUser = InferSelectModel<typeof usersTable>

// Related types
type Agent = InferSelectModel<typeof agentsTable>
type AgentWithCredentials = Agent & {
  credentials: InferSelectModel<typeof credentialsTable> | null
}
type Onboarding = InferSelectModel<typeof onboardingTable>
type Credential = InferSelectModel<typeof credentialsTable>
type PostFeedbackDisplay = InferSelectModel<typeof postFeedbackDisplayTable>
type Preferences = InferSelectModel<typeof userPreferences>
type Character = InferSelectModel<typeof charactersTable>
type UserMetadata = InferSelectModel<typeof userMetadataTable>
type Organization = InferSelectModel<typeof agencyTable>
type JoinRequestWithAgency = InferSelectModel<typeof agencyJoinRequestsTable> & {
  agency: Organization
}
type AgencyRole = InferSelectModel<typeof agencyUserRolesTable>

// Options type for getUserInfo
export type GetUserInfoOptions = {
  withOnboarding?: boolean
  withCredentials?: boolean
  withPostFeedbackDisplay?: boolean
  withPreferences?: boolean
  withAgents?: boolean
  withCharacters?: boolean
  withMetadata?: boolean
  withOrganization?: boolean
  withJoinRequests?: boolean
  withAgencyRole?: boolean
}

// Export related types for use in other files
export type {
  Agent,
  AgentWithCredentials,
  BaseUser,
  Character,
  Credential,
  JoinRequestWithAgency,
  Onboarding,
  Organization,
  PostFeedbackDisplay,
  Preferences,
  UserMetadata,
}

// Conditional type to build the user type based on options
export type UserWithRelations<T extends GetUserInfoOptions> = BaseUser & {
  supabaseMetadata: SupabaseUserMetadata
} & (T["withAgents"] extends true
    ? T["withCredentials"] extends true
      ? { agents: AgentWithCredentials[] }
      : { agents: Agent[] }
    : object) &
  (T["withOnboarding"] extends true ? { onboarding: Onboarding[] } : object) &
  (T["withCredentials"] extends true ? { credentials: Credential[] } : object) &
  (T["withPostFeedbackDisplay"] extends true
    ? { postFeedbackDisplay: PostFeedbackDisplay[] }
    : object) &
  (T["withPreferences"] extends true ? { preferences: Preferences } : object) &
  (T["withCharacters"] extends true ? { characters: Character[] } : object) &
  (T["withMetadata"] extends true ? { metadata: UserMetadata | null } : object) &
  (T["withOrganization"] extends true ? { organization: Organization | null } : object) &
  (T["withJoinRequests"] extends true ? { joinRequests: JoinRequestWithAgency[] } : object) &
  (T["withAgencyRole"] extends true ? { agencyRole: AgencyRole | null } : object)
// Success result type
export type GetUserInfoSuccess<T extends GetUserInfoOptions> = {
  data: UserWithRelations<T>
  error: null
}

// Error result type
export type GetUserInfoError = {
  data: null
  error: string
}

// Combined result type
export type GetUserInfoResult<T extends GetUserInfoOptions> =
  | GetUserInfoSuccess<T>
  | GetUserInfoError

export async function getUserInfo<T extends GetUserInfoOptions>(
  optionalProperties: T = {
    withOnboarding: false,
    withCredentials: false,
    withPostFeedbackDisplay: false,
    withPreferences: false,
    withAgents: false,
    withCharacters: false,
    withMetadata: false,
    withOrganization: false,
    withJoinRequests: false,
    withAgencyRole: false,
  } as T,
): Promise<GetUserInfoResult<T>> {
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
      organization: optionalProperties.withOrganization ? true : undefined,
      joinRequests: optionalProperties.withJoinRequests
        ? {
            with: {
              agency: true,
            },
          }
        : undefined,
      agencyRole: optionalProperties.withAgencyRole ? true : undefined,
    },
  })

  if (!user) {
    return { data: null, error: "User not found" }
  }

  // Build the result object with proper typing
  // Using a mutable record to allow dynamic property assignment
  const returnedUser: Record<string, unknown> = {
    ...user,
    supabaseMetadata: data.user.user_metadata as SupabaseUserMetadata,
  }

  if (optionalProperties.withCredentials && "credentials" in user && user.credentials) {
    returnedUser.credentials = (user.credentials as Credential[]).map((credential) => {
      if (credential.data.client === "twitter" && "password" in credential.data) {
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

  if (optionalProperties.withPreferences && !("preferences" in user && user.preferences)) {
    const newPreferences = await createUserPreferences(data.user.id)
    returnedUser.preferences = newPreferences ?? defaultPreferences
  }

  return { data: returnedUser as UserWithRelations<T>, error: null }
}
