"use client"

export interface UpdateSubscriptionParams {
  targetPlan: "STANDARD" | "PRO"
  billingInterval: "monthly" | "yearly"
}

export interface UpdateSubscriptionResponse {
  subscriptionId: string
  status: string
  currentPriceId: string
  upcomingInvoice: {
    amountDue: number
    amountPaid: number
    amountRemaining: number
    total: number
    subtotal: number
    currency: string
  }
  message: string
}

export async function updateSubscriptionPlan(params: UpdateSubscriptionParams): Promise<{
  data: UpdateSubscriptionResponse | null
  error: string | null
}> {
  try {
    const response = await fetch("/api/stripe/update-subscription", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(params),
    })

    const result = await response.json()

    if (!response.ok) {
      return {
        data: null,
        error: result.error || "Failed to update subscription",
      }
    }

    return {
      data: result,
      error: null,
    }
  } catch (error) {
    console.error("Failed to update subscription:", error)
    return {
      data: null,
      error: "Failed to update subscription. Please try again.",
    }
  }
}