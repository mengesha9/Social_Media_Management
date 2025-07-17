import { db, eq, usersTable } from "@squib/db"
import { TEST_MODE_CONFIG } from "./testModeConfig"

/**
 * Creates or finds a test user for Stripe webhook testing
 * This ensures webhooks have a valid user to work with
 */
export async function ensureTestUser(stripeCustomerId: string) {
  if (!TEST_MODE_CONFIG.enableTestMode) {
    return null
  }

  try {
    // First check if we already have a user with this stripe customer ID
    const existingUser = await db.query.usersTable.findFirst({
      where: eq(usersTable.stripeCustomerId, stripeCustomerId),
    })

    if (existingUser) {
      console.log("Found existing test user:", existingUser.id)
      return existingUser
    }

    // Check if we have a test user we can update
    const testUser = await db.query.usersTable.findFirst({
      where: eq(usersTable.email, TEST_MODE_CONFIG.testUser.email),
    })

    if (testUser) {
      // Update the test user with the new stripe customer ID
      const [updatedUser] = await db
        .update(usersTable)
        .set({ stripeCustomerId })
        .where(eq(usersTable.id, testUser.id))
        .returning()

      console.log("Updated test user with new Stripe ID:", updatedUser.id)
      return updatedUser
    }

    console.log("No test user found - webhooks will need a real user")
    return null
  } catch (error) {
    console.error("Error ensuring test user:", error)
    return null
  }
}

/**
 * Get or create a user for webhook testing
 * Falls back to test user if the real user is not found
 */
export async function getUserForWebhook(stripeCustomerId: string) {
  // Try to find the real user first
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.stripeCustomerId, stripeCustomerId),
  })

  if (user) {
    return user
  }

  // In test mode, try to use or create a test user
  if (TEST_MODE_CONFIG.enableTestMode) {
    console.log("User not found, attempting to use test user for webhook")
    return await ensureTestUser(stripeCustomerId)
  }

  return null
}