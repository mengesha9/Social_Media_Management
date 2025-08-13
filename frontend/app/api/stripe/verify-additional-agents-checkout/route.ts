import { NextResponse } from "next/server"
import Stripe from "stripe"
import { db, usersTable, eq } from "@squib/db"
import logger from "@squib/logger"
import { getUserInfo } from "@/fetches/user/getUserInfo"

const stripe = new Stripe(process.env.STRIPE_SK!)

export async function POST(request: Request) {
  try {
    const { data: userData, error: authError } = await getUserInfo()
    
    if (authError || !userData) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { sessionId } = body

    if (!sessionId) {
      return NextResponse.json(
        { error: "Session ID is required" },
        { status: 400 }
      )
    }

    // Retrieve the checkout session from Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['subscription', 'subscription.items']
    })

    if (!session) {
      return NextResponse.json(
        { error: "Invalid checkout session" },
        { status: 400 }
      )
    }

    // Verify this session belongs to the current user
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userData.id))
      .limit(1)

    if (!user || user.stripeCustomerId !== session.customer) {
      return NextResponse.json(
        { error: "Session does not belong to current user" },
        { status: 403 }
      )
    }

    // Check if payment was successful
    if (session.payment_status !== 'paid') {
      return NextResponse.json(
        { error: "Payment not completed" },
        { status: 400 }
      )
    }

    // IDEMPOTENCY CHECK: Check if we've already processed this session
    // We'll check if the user's concurrent limit has already been updated
    // by checking if it matches what we would expect after processing
    const expectedQuantity = parseInt(session.metadata?.quantity || "1")
    const expectedNewLimit = Math.min(10, user.concurrentAgentLimit + expectedQuantity)
    
    // Get fresh user data to check current state
    const [currentUser] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .limit(1)
    
    if (currentUser && currentUser.concurrentAgentLimit === expectedNewLimit) {
      // Already processed, return success without modifying
      logger.info(`[verify-additional-agents] Session ${sessionId} already processed for user ${user.id}`)
      return NextResponse.json({
        success: true,
        newLimit: currentUser.concurrentAgentLimit,
        quantity: expectedQuantity,
        message: `Already processed - you can run ${currentUser.concurrentAgentLimit} agents concurrently`,
        alreadyProcessed: true
      })
    }

    // Get the quantity from session metadata or subscription items
    let quantity = parseInt(session.metadata?.quantity || "0")
    
    if (!quantity && session.subscription) {
      // Try to get from subscription if it's expanded
      const subscription = session.subscription as Stripe.Subscription
      if (subscription.items?.data) {
        // Only count additional agent items if we know the price ID
        const additionalAgentPriceId = process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID
        if (additionalAgentPriceId) {
          quantity = subscription.items.data
            .filter(item => item.price.id === additionalAgentPriceId)
            .reduce((sum, item) => sum + (item.quantity || 1), 0)
        } else {
          quantity = subscription.items.data.reduce((sum, item) => sum + (item.quantity || 1), 0)
        }
      }
    }

    if (!quantity) {
      quantity = 1 // Default to 1 if we can't determine
    }

    logger.info(`[verify-additional-agents] Processing checkout for user ${user.id}, quantity: ${quantity}, current limit: ${user.concurrentAgentLimit}`)

    // Update the concurrent agent limit immediately
    const newLimit = Math.min(10, user.concurrentAgentLimit + quantity)
    
    const [updatedUser] = await db
      .update(usersTable)
      .set({
        concurrentAgentLimit: newLimit,
      })
      .where(eq(usersTable.id, user.id))
      .returning({ 
        id: usersTable.id, 
        concurrentAgentLimit: usersTable.concurrentAgentLimit,
        plan: usersTable.plan 
      })

    if (!updatedUser) {
      logger.error(`[verify-additional-agents] Failed to update user concurrent agent limit`)
      return NextResponse.json(
        { error: "Failed to update agent limit" },
        { status: 500 }
      )
    }

    logger.info(`[verify-additional-agents] Successfully updated user ${updatedUser.id} concurrent limit from ${user.concurrentAgentLimit} to ${updatedUser.concurrentAgentLimit}`)

    return NextResponse.json({
      success: true,
      newLimit: updatedUser.concurrentAgentLimit,
      quantity: quantity,
      message: `Successfully added ${quantity} additional agent${quantity !== 1 ? 's' : ''}`
    })

  } catch (error) {
    logger.error("[verify-additional-agents] Error verifying checkout:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    })
    
    return NextResponse.json(
      { error: "Failed to verify checkout session" },
      { status: 500 }
    )
  }
}