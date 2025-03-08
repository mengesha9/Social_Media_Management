"use server"
import Stripe from "stripe"

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  //   apiVersion: "2024-12-18.acacia",
  apiVersion: "2025-02-24.acacia",
})

export interface AgentSubscription {
  subscriptionId: string
  subscriptionItemId: string
  status: string
}

export const createCustomer = async (email: string, userId: string) => {
  try {
    const customer = await stripe.customers.create({
      email,
      metadata: {
        userId,
        productId: "prod_Rey7bqsQhJoikq",
      },
    })
    return customer
  } catch (error) {
    console.error("Error creating Stripe customer:", error)
    throw error
  }
}

export const createMeteredSubscription = async (customerId: string) => {
  try {
    console.log("Creating metered subscription for customer:", customerId)

    // First, create a subscription
    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      items: [
        {
          price: "price_1QleAxFfI2kt71w5pZ8KJyid",
        },
      ],
      payment_behavior: "default_incomplete",
      payment_settings: {
        save_default_payment_method: "on_subscription",
      },
      expand: ["latest_invoice.payment_intent"],
      metadata: {
        productId: "prod_ReXKZtLgNkI2o8",
      },
    })

    console.log("Raw subscription data:", JSON.stringify(subscription, null, 2))

    if (!subscription.items.data[0]?.id) {
      throw new Error(
        "No subscription item ID found in the created subscription"
      )
    }

    const subscriptionData = {
      subscriptionId: subscription.id,
      subscriptionItemId: subscription.items.data[0].id,
      status: subscription.status,
    }

    console.log("Returning subscription data:", subscriptionData)
    return subscriptionData
  } catch (error) {
    console.error("Error creating Stripe subscription:", error)
    throw error
  }
}

// export const reportUsage = async (
//   subscriptionId: string,
//   activeAgentCount: number
// ) => {
//   try {
//     console.log('Reporting usage:', {
//       subscriptionId,
//       quantity: activeAgentCount,
//       timestamp: Math.floor(Date.now() / 1000),
//     });

//     // Get the subscription to find the meter
//     const subscription = await stripe.subscriptions.retrieve(subscriptionId);
//     const subscriptionItem = subscription.items.data[0];

//     if (!subscriptionItem) {
//       throw new Error('No subscription item found');
//     }

//     // Report usage using the new metered billing API
//     const meterEvent = await stripe.subscriptions.update(subscriptionId, {
//       items: [{
//         id: subscriptionItem.id,
//         metadata: {
//           current_usage: activeAgentCount.toString(),
//           last_reported: new Date().toISOString(),
//         },
//       }],
//     });

//     console.log('Usage reported:', meterEvent);
//     return meterEvent;
//   } catch (error) {
//     console.error('Error reporting usage:', error);
//     throw error;
//   }
// }

export const getSubscription = async (subscriptionId: string) => {
  try {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId)
    return subscription
  } catch (error) {
    console.error("Error retrieving subscription:", error)
    throw error
  }
}

export const getCustomer = async (customerId: string) => {
  try {
    const customer = await stripe.customers.retrieve(customerId)
    return customer
  } catch (error) {
    console.error("Error retrieving customer:", error)
    throw error
  }
}

export const createAgentSubscription = async (
  customerId: string,
  agentName: string
) => {
  try {
    console.log("Creating subscription for agent:", agentName)

    // Create a subscription for this specific agent with metered billing
    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      items: [
        {
          price: "price_1QleAxFfI2kt71w5pZ8KJyid", // Make sure this is your metered price ID
        },
      ],
      payment_behavior: "default_incomplete",
      payment_settings: {
        save_default_payment_method: "on_subscription",
      },
      metadata: {
        agentName,
        productId: "prod_ReXKZtLgNkI2o8",
      },
    })

    if (!subscription.items.data[0]?.id) {
      throw new Error(
        "No subscription item ID found in the created subscription"
      )
    }

    const subscriptionData: AgentSubscription = {
      subscriptionId: subscription.id,
      subscriptionItemId: subscription.items.data[0].id,
      status: subscription.status,
    }

    console.log("Created agent subscription:", subscriptionData)
    return subscriptionData
  } catch (error) {
    console.error("Error creating agent subscription:", error)
    throw error
  }
}

export const reportAgentUsage = async (
  subscriptionId: string,
  activeMinutes: number,
  totalMinutesInMonth: number
) => {
  try {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId)
    const customerId = subscription.customer as string

    const response = await fetch(
      "https://api.stripe.com/v1/billing/meter_events",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
          "Content-Type": "application/x-www-form-urlencoded",
          "Stripe-Version": "2024-12-18.acacia",
        },
        body: new URLSearchParams({
          event_name: "ai_agent_deployment_meter",
          "payload[stripe_customer_id]": customerId,
          "payload[value]": activeMinutes.toString(),
          identifier: `${subscriptionId}_${Math.floor(Date.now() / 1000)}`,
          timestamp: Math.floor(Date.now() / 1000).toString(),
        }).toString(),
      }
    )

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(`Failed to report usage: ${JSON.stringify(errorData)}`)
    }

    const data = await response.json()
    console.log("Usage reported (Meter Events API):", data)
    return data
  } catch (error) {
    console.error("Error reporting agent usage:", error)
    throw error
  }
}

export const checkSubscription = async (subscriptionId: string) => {
  try {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
      expand: ["latest_invoice", "customer"],
    })
    return subscription
  } catch (error) {
    console.error("Error checking subscription:", error)
    throw error
  }
}

export const cancelSubscription = async (
  subscriptionId: string,
  cancelAtPeriodEnd: boolean = false
) => {
  try {
    let subscription
    if (cancelAtPeriodEnd) {
      subscription = await stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true,
      })
    } else {
      // subscription = await stripe.subscriptions.cancel(subscriptionId);
    }
    return subscription
  } catch (error) {
    console.error("Error canceling subscription:", error)
    throw error
  }
}

export default stripe
