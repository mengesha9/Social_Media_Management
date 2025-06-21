import { getUserInfo } from "@/fetches/user/getUserInfo"
import { InferSelectModel, onboardingTable } from "@squib/db"

export type UserInfo = NonNullable<
  Awaited<ReturnType<typeof getUserInfo>>["data"]
>

export type UserInfoWithOnboarding = UserInfo & {
  onboarding: InferSelectModel<typeof onboardingTable>
}
