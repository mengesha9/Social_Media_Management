import { Request, Response } from "express"
import Stripe from "stripe"
import createClient from "../utils/createClient"
import { db, eq, usersTable } from "@squib/db"

const monthlyPriceId = process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID

if (!monthlyPriceId) {
  throw new Error("NEXT_PUBLIC_MONTHLY_PRICE_ID is not set")
}

export default async function updateSubscription(req: Request, res: Response) {
  console.log("Updating subscription")
  const { subscription } = req.body as { subscription: Stripe.Subscription }
  console.log("Subscription: ", subscription.items.data[0].price.id)
  switch (subscription.items.data[0].price.id) {
    case monthlyPriceId:
      console.log("Updating to monthly subscription")
      const { data, error } = await createMonthlySubscription(subscription)
      if (error || !data) {
        console.log("Error creating monthly subscription: ", error)
        return res.status(500).send({ error: error, data: null })
      }
      console.log("Monthly subscription created")
      return res.status(200).send({ data: data, error: null })
    default:
      console.log("Invalid price ID: ", subscription.items.data[0].price.id)
      return res.status(400).send("Invalid price ID")
  }
  res.status(200).send("Subscription updated")
}

const createMonthlySubscription = async (subscription: Stripe.Subscription) => {
  const stripeCustomerId =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id

  try {
    const supabase = createClient()
    console.log("Updating user with stripe customer id: ", stripeCustomerId)
    const isTrialSubscription = subscription.status === "trialing"

    const updateData: any = {
      plan: isTrialSubscription ? "trial" : "monthly",
    }

    if (isTrialSubscription) {
      const trialStartDate = new Date()
      const trialEndDate = new Date(trialStartDate)
      trialEndDate.setDate(trialEndDate.getDate() + 3)

      updateData.hasUsedTrial = true
      updateData.trialStartedAt = trialStartDate
      updateData.trialEndsAt = trialEndDate
    }

    const [updatedUser] = await db
      .update(usersTable)
      .set(updateData)
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
      .returning({ id: usersTable.id })

    if (!updatedUser) {
      console.log("Failed to update user, no user returned: ", updatedUser)
      return { data: null, error: "User not found" }
    }

    // check their metadata first
    const { data, error } = await supabase.auth.admin.getUserById(updatedUser.id)

    if (!data.user || error) {
      console.log("Failed to update user, no user returned or error")
      return { data: null, error: "User not found" }
    }

    if (parseInt(data.user.user_metadata.pending_access) !== 4) {
      // only if they are a new user, then they are in onboarding flow
      await supabase.auth.admin.updateUserById(updatedUser.id, {
        user_metadata: { pending_access: 1 },
      })
    }

    return { data: true, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: error }
  }
}
