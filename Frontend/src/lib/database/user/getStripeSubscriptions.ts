import { db } from "@/db"
import { subscriptionsTable } from "@/db/schema/stripe/subscriptions-schema"
import { eq } from "drizzle-orm"

export const getStripeSubscriptions = async (userId: string) => {
  try {
    const subscriptions = await db.query.subscriptionsTable.findMany({
      where: eq(subscriptionsTable.userId, userId),
    })
    return { data: subscriptions, error: null }
  } catch (error) {
    return { data: [], error: "Error fetching subscriptions" }
  }
}

export type StripeSubscription = NonNullable<
  Awaited<ReturnType<typeof getStripeSubscriptions>>
>["data"][number]
