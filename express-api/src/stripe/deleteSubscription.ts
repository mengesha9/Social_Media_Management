import { db, eq, usersTable } from "@squib/db"
import { Request, Response } from "express"
import Stripe from "stripe"

export default async function deleteSubscription(req: Request, res: Response) {
  console.log("Deleting subscription :(")
  const { subscription } = req.body as { subscription: Stripe.Subscription }
  const stripeCustomerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id

  await db
    .update(usersTable)
    .set({ plan: "free" })
    .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
  return res.status(200).send({ data: true, error: null })
}
