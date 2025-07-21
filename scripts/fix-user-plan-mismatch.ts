/**
 * Script to fix user plan mismatches where the database plan doesn't match their actual Stripe subscription
 * Run this script to update a user's plan based on their current Stripe subscription
 * 
 * Usage: pnpm tsx scripts/fix-user-plan-mismatch.ts <user-email>
 */

import { db, usersTable, eq } from "@squib/db"
import Stripe from "stripe"
import * as dotenv from "dotenv"

// Load environment variables
dotenv.config({ path: ".env.local" })

const stripe = new Stripe(process.env.STRIPE_SK!)

async function fixUserPlanMismatch(userEmail: string) {
  try {
    console.log(`Fixing plan mismatch for user: ${userEmail}`)
    
    // Get user from database
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, userEmail))
      .limit(1)
    
    if (!user) {
      console.error("User not found")
      return
    }
    
    console.log(`Current user data:`)
    console.log(`- Plan: ${user.plan}`)
    console.log(`- Agent Limit: ${user.agentLimit}`)
    console.log(`- Stripe Customer ID: ${user.stripeCustomerId}`)
    
    if (!user.stripeCustomerId) {
      console.error("User has no Stripe customer ID")
      return
    }
    
    // Get active subscriptions from Stripe
    const subscriptions = await stripe.subscriptions.list({
      customer: user.stripeCustomerId,
      status: "active",
      limit: 10,
    })
    
    if (subscriptions.data.length === 0) {
      console.log("No active subscriptions found")
      return
    }
    
    const activeSubscription = subscriptions.data[0]
    const priceId = activeSubscription.items.data[0].price.id
    
    console.log(`\nActive Stripe subscription:`)
    console.log(`- Subscription ID: ${activeSubscription.id}`)
    console.log(`- Status: ${activeSubscription.status}`)
    console.log(`- Price ID: ${priceId}`)
    
    // Determine the correct plan based on price ID
    let correctPlan: "standard" | "pro" = "pro"
    let correctAgentLimit = 10
    
    // Check if it's a standard plan price ID
    if (
      priceId === process.env.NEXT_PUBLIC_STANDARD_PRICE_ID ||
      priceId === process.env.NEXT_PUBLIC_STANDARD_YEARLY_PRICE_ID
    ) {
      correctPlan = "standard"
      correctAgentLimit = 3
    }
    
    // Update the user's plan if it doesn't match
    if (user.plan !== correctPlan || user.agentLimit !== correctAgentLimit) {
      console.log(`\nUpdating user plan from ${user.plan} to ${correctPlan}`)
      console.log(`Updating agent limit from ${user.agentLimit} to ${correctAgentLimit}`)
      
      await db
        .update(usersTable)
        .set({
          plan: correctPlan,
          agentLimit: correctAgentLimit,
        })
        .where(eq(usersTable.id, user.id))
      
      console.log("✅ User plan updated successfully")
    } else {
      console.log("✅ User plan is already correct")
    }
    
  } catch (error) {
    console.error("Error fixing user plan:", error)
  } finally {
    process.exit(0)
  }
}

// Get email from command line arguments
const userEmail = process.argv[2]

if (!userEmail) {
  console.error("Please provide a user email as an argument")
  console.error("Usage: pnpm tsx scripts/fix-user-plan-mismatch.ts <user-email>")
  process.exit(1)
}

fixUserPlanMismatch(userEmail)