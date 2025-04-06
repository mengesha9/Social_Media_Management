import { usersTable } from "@/db/schema/user/user-schema"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { InferSelectModel } from "drizzle-orm"

export type UserInfo = NonNullable<
  Awaited<ReturnType<typeof getUserInfo>>["data"]
>
