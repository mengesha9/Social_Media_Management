import { type GetUserInfoOptions, type UserWithRelations } from "@/fetches/user/getUserInfo"

// Re-export UserWithRelations as UserInfo for backwards compatibility
export type UserInfo<T extends GetUserInfoOptions = object> = UserWithRelations<T>

// Re-export options type
export type { GetUserInfoOptions }

// Legacy type aliases for backward compatibility
export type UserInfoWithOnboarding = UserInfo<{ withOnboarding: true }>
