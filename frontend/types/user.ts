import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  InferSelectModel,
  onboardingTable,
  postFeedbackDisplayTable,
} from "@squib/db"

export type UserInfo = NonNullable<
  Awaited<ReturnType<typeof getUserInfo>>["data"]
>

export type UserInfoWithOnboarding = UserInfo & {
  onboarding: InferSelectModel<typeof onboardingTable>
}

export type UserInfoWithPostFeedbackDisplay = UserInfo & {
  postFeedbackDisplay: InferSelectModel<typeof postFeedbackDisplayTable>[]
}
