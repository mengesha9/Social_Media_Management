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
    ? T extends { withCredentials: true }
      ? {
          agents: AgentInfo<{ withCredentials: true }>[]
        }
      : {
          agents: AgentInfo<{}>[]
        }
    : {})

// Legacy type aliases for backward compatibility - but now onboarding is an array
export type UserInfoWithOnboarding = UserInfo<{ withOnboarding: true }>
