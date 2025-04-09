import { getStripeData } from "@/fetches/user/getStripeData"

export type StripeData = NonNullable<
  Awaited<ReturnType<typeof getStripeData>>["data"]
>
