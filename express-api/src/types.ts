// lets keep this file small

import { InferSelectModel, onboardingTable, tweetDumpTable } from "@squib/db"
import getUserInfo from "./utils/getUserInfo"

export type UserInfo = NonNullable<Awaited<ReturnType<typeof getUserInfo>>["data"]>

export type UserInfoWithOnboarding = NonNullable<
  Awaited<ReturnType<typeof getUserInfo>>["data"]
> & {
  onboarding: InferSelectModel<typeof onboardingTable>
}

export type DatabaseTweet = InferSelectModel<typeof tweetDumpTable>
