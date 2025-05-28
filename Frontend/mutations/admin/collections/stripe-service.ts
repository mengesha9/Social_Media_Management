import Stripe from "stripe"

interface CustomerData {
  email: string
  fullName: string
}

interface CustomerResponse {
  customer: Stripe.Customer | null
  error?: string
}

/**
 * Creates a new Stripe customer
 */
export async function createStripeCustomer(
  customerData: CustomerData,
  stripeSecretKey: string
): Promise<CustomerResponse> {
  try {
    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2025-02-24.acacia",
    })

    const customer = await stripe.customers.create({
      email: customerData.email,
      name: customerData.fullName,
    })

    if (!customer) {
      return {
        customer: null,
        error: "Failed to create Stripe customer",
      }
    }

    return { customer }
  } catch (error) {
    console.error("Stripe customer creation error:", error)
    return {
      customer: null,
      error: "Failed to create Stripe customer",
    }
  }
}

/**
 * Deletes a Stripe customer (used for rollback)
 */
export async function deleteStripeCustomer(
  customerId: string,
  stripeSecretKey: string
): Promise<void> {
  try {
    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2025-02-24.acacia",
    })

    await stripe.customers.del(customerId)
  } catch (error) {
    console.error("Failed to delete Stripe customer:", error)
    // Don't throw here as this is cleanup
  }
}
