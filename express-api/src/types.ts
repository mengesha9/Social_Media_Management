// lets keep this file small

import { InferSelectModel, onboardingTable } from "@squib/db"
import getUserInfo from "./utils/getUserInfo"

export type UserInfoWithOnboarding = NonNullable<
  Awaited<ReturnType<typeof getUserInfo>>["data"]
> & {
  onboarding: InferSelectModel<typeof onboardingTable>
}
