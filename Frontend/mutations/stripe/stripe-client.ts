import { UserInfo } from "@/types/user"
import { loadStripe } from "@stripe/stripe-js"
import {
  createSubscriptionCheckout,
  upgradeFromHourlyToMonthly,
} from "./stripe-server"

const STRIPE_PK = process.env.NEXT_PUBLIC_STRIPE_PK

// just to make sure this isn't imported on the server
export const upgradeSubscription = async (
  plan: "HOURLY" | "MONTHLY" | "ADDITIONAL_AGENT",
  userPlan: UserInfo["plan"]
) => {
  try {
    let session
    if (userPlan === "hourly" && plan === "MONTHLY") {
      session = JSON.parse(await upgradeFromHourlyToMonthly())
    } else {
      session = JSON.parse(await createSubscriptionCheckout(plan))
    }

    if (!session.data || session.error) {
      return { data: null, error: session.error }
    }

    if (!STRIPE_PK) {
      return { data: null, error: "Stripe Public Key not found" }
    }
    const stripe = await loadStripe(STRIPE_PK)
    if (!stripe) {
      return { data: null, error: "Failed to load Stripe" }
    }
    const res = await stripe.redirectToCheckout({
      sessionId: session.data.id,
    })
    if (res?.error) {
      return { data: null, error: res.error.message }
    }
    return { data: res, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "An unknown error occurred" }
  }
}
