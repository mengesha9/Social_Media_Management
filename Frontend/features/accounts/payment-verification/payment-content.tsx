import { PaymentSuccess, PaymentFailed } from "./payment-provider"
import { db, usersTable } from "@squib/db"
import { eq } from "drizzle-orm"

export default async function PaymentContent({ userId }: { userId?: string }) {
  if (!userId) {
    return <PaymentFailed />
  }

  try {
    // Find the user in the database
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user) {
      return <PaymentFailed />
    }

    // If the user is on the free plan, update to monthly
    if (user.plan === "free") {
      await db
        .update(usersTable)
        .set({ plan: "monthly" })
        .where(eq(usersTable.id, userId))
    }

    return <PaymentSuccess userId={userId} />

  } catch {
    return <PaymentFailed />
  }
} 