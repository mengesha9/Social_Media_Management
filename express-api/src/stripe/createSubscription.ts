import { db, eq, usersTable } from "@squib/db"
import { Request, Response } from "express"
import Stripe from "stripe"

const MONTHLY_PRICE_ID = process.env.MONTHLY_PRICE_ID

if (!MONTHLY_PRICE_ID) {
  throw new Error("MONTHLY_PRICE_ID is not set")
}

export default async function createSubscription(req: Request, res: Response) {
  console.log("Creating subscription! ")
  const { subscription } = req.body as { subscription: Stripe.Subscription }
  console.log("Subscription: ", subscription.items.data[0].price.id)
  switch (subscription.items.data[0].price.id) {
    case MONTHLY_PRICE_ID:
      const { data, error } = await createMonthlySubscription(subscription)
      if (error || !data) {
        return res.status(500).send({ error: error, data: null })
      }
      return res.status(200).send({ data: data, error: null })
    default:
      return res.status(400).send("Invalid price ID")
  }
}

const createMonthlySubscription = async (subscription: Stripe.Subscription) => {
  const stripeCustomerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id

  try {
    console.log("Updating user with stripe customer id: ", stripeCustomerId)
    await db
      .update(usersTable)
      .set({
        plan: "monthly",
      })
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))

    return { data: true, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: error }
  }
}
