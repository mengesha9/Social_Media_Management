import { getUserInfo } from "../user/getUserInfo"
import Stripe from "stripe"
import { Invoice } from "./types"

const sk = process.env.STRIPE_SK
const ADDITIONAL_AGENT_PRICE_ID =
  process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID

if (!sk) {
  throw new Error("Stripe secret key not found")
}

export const getUserInvoiceInfo = async () => {
  try {
    const user = await getUserInfo()
    if (!user) {
      return { data: null, error: "User not found" }
    }

    if (user.plan === "free") {
      return {
        data: {
          type: "free",
          items: [],
        } as Invoice,
        error: null,
      }
    }

    const stripe = new Stripe(sk, {
      apiVersion: "2025-02-24.acacia",
    })
    if (!stripe) {
      return { data: null, error: "Stripe not found" }
    }

    let invoice: Invoice | null = null
    if (user.plan === "hourly") {
      const stripeInvoice = await stripe.invoices.retrieveUpcoming({
        customer: user.stripeCustomerId,
      })

      invoice = {
        type: "hourly",
        items: stripeInvoice.lines.data.map((item) => {
          const isFlatFee =
            item.description === "Squib Hourly Access (at $50.00 / month)"
          return {
            subscriptionId: item.id,
            period_end: new Date(item.period.end * 1000),
            description: isFlatFee ? "Hourly Plan" : "Usage Cost",
            amount: isFlatFee ? item.amount : 28.33,
            quantity: isFlatFee ? 1 : item.quantity || 0,
          }
        }),
      }
    }
    if (user.plan === "monthly") {
      const subs = user.subscriptions.filter(
        (item) => item.subscriptionStatus === "active"
      )
      invoice = {
        type: "monthly",
        items: subs
          .map((item) => ({
            subscriptionId: item.subscriptionId,
            period_end: item.periodEnd,
            description:
              item.priceId === ADDITIONAL_AGENT_PRICE_ID
                ? "Additional Agent"
                : "Growth Plan",
            amount: item.priceId === ADDITIONAL_AGENT_PRICE_ID ? 75000 : 200000,
            quantity: 1,
          }))
          .sort((a, b) => a.period_end.getTime() - b.period_end.getTime()),
      }
    }

    if (!invoice) {
      return { data: null, error: "Invoice not found" }
    }

    return { data: invoice, error: null }
  } catch (error) {
    console.error("Error getting user invoice info:", error)
    return { data: null, error: (error as Stripe.StripeRawError).message }
  }
}
