// lets keep this file small

import { InferSelectModel, tweetDumpTable } from "@squib/db"
import getUserInfo from "./utils/getUserInfo"

export type UserInfo = NonNullable<
  Awaited<ReturnType<typeof getUserInfo>>["data"]
>

export type UserInfoWithOnboarding = NonNullable<
  Awaited<ReturnType<typeof getUserInfo>>["data"]
> & {
  onboarding: NonNullable<
    Awaited<ReturnType<typeof getUserInfo>>["data"]
  >["onboarding"]
}

export type DatabaseTweet = InferSelectModel<typeof tweetDumpTable>
