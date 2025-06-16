// lets keep this file small

import getUserInfo from "./utils/getUserInfo"

export type UserInfo = NonNullable<
  Awaited<ReturnType<typeof getUserInfo>>["data"]
>
