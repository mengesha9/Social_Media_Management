import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  agentsTable,
  credentialsTable,
  InferSelectModel,
  onboardingTable,
  postFeedbackDisplayTable,
  userPreferences,
} from "@squib/db"
import { AgentInfo } from "./agent"

// Get the raw user type from getUserInfo
type RawUserInfo = NonNullable<Awaited<ReturnType<typeof getUserInfo>>["data"]>

// Base user type without optional properties
export type BaseUserInfo = Omit<
  RawUserInfo,
  "onboarding" | "credentials" | "postFeedbackDisplay" | "preferences" | "agents"
>

// Type parameters interface
export interface UserInfoParams {
  withAgents?: boolean
  withOnboarding?: boolean
  withCredentials?: boolean
  withPostFeedbackDisplay?: boolean
  withPreferences?: boolean
}

// Conditional type that includes properties based on parameters
export type UserInfo<T extends UserInfoParams = {}> = BaseUserInfo &
  (T extends { withOnboarding: true }
    ? { onboarding: InferSelectModel<typeof onboardingTable>[] }
    : {}) &
  (T extends { withCredentials: true }
    ? { credentials: InferSelectModel<typeof credentialsTable>[] }
    : {}) &
  (T extends { withPostFeedbackDisplay: true }
    ? {
        postFeedbackDisplay: InferSelectModel<typeof postFeedbackDisplayTable>[]
      }
    : {}) &
  (T extends { withPreferences: true }
    ? { preferences: InferSelectModel<typeof userPreferences> }
    : {}) &
  (T extends { withAgents: true }
    ? {
        agents: AgentInfo<{ withCredentials: true }>[]
      }
    : {})

// Legacy type aliases for backward compatibility - but now onboarding is an array
export type UserInfoWithOnboarding = UserInfo<{ withOnboarding: true }>
export type UserInfoWithPostFeedbackDisplay = UserInfo<{
  withPostFeedbackDisplay: true
}>
export type UserInfoWithPreferences = UserInfo<{ withPreferences: true }>

// For functions that expect a single onboarding record (backward compatibility)
export type UserInfoWithSingleOnboarding = BaseUserInfo & {
  onboarding: InferSelectModel<typeof onboardingTable> | null
}

// Convenience types for common combinations
export type UserInfoWithAll = UserInfo<{
  withOnboarding: true
  withCredentials: true
  withPostFeedbackDisplay: true
  withPreferences: true
}>
