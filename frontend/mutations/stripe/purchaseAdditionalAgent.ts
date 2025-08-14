"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"

export async function purchaseAdditionalAgent(quantity: number) {
  try {
    const { data: user, error } = await getUserInfo()
    
    if (error || !user) {
      return {
        data: null,
        error: "Authentication required"
      }
    }

    // Check if user is on Pro plan or Pro trial (Pro trial has agentLimit of 10)
    const isProOrProTrial = user.plan === "pro" || (user.plan === "trial" && user.agentLimit === 10)
    
    if (!isProOrProTrial) {
      return {
        data: null,
        error: "Additional agents are only available for Pro plan users"
      }
    }

    // This mutation is used by the original AdditionalAgentsCard component
    // We'll redirect to our new API endpoint
    const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/stripe/additional-agents-checkout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        quantity,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      return {
        data: null,
        error: error.error || "Failed to create checkout session"
      }
    }

    const data = await response.json()
    
    return {
      data: {
        url: data.checkoutUrl,
        sessionId: data.sessionId
      },
      error: null
    }

  } catch (error) {
    return {
      data: null,
      error: "Failed to create checkout session"
    }
  }
}