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

    // Get the quantity from session metadata
    const quantity = parseInt(session.metadata?.quantity || "1")
    const initialLimit = user.concurrentAgentLimit
    const expectedNewLimit = Math.min(10, initialLimit + quantity)
    
    logger.info(`[verify-additional-agents] Verifying checkout for user ${user.id}, quantity: ${quantity}, session: ${sessionId}, initial limit: ${initialLimit}, expected: ${expectedNewLimit}`)

    // DON'T UPDATE THE DATABASE HERE - The webhook handles the actual update
    // This endpoint polls for the webhook to complete and returns the updated state
    
    // Poll for the webhook to complete (max 10 seconds)
    let currentUser = user
    let attempts = 0
    const maxAttempts = 20 // 20 * 500ms = 10 seconds
    
    while (attempts < maxAttempts) {
      // Get fresh user data to check if webhook has processed
      const [freshUser] = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.id, user.id))
        .limit(1)
      
      if (!freshUser) {
        logger.error(`[verify-additional-agents] User not found after checkout`)
        return NextResponse.json(
          { error: "User not found" },
          { status: 404 }
        )
      }
      
      currentUser = freshUser
      
      // Check if the webhook has processed (limit has been updated)
      if (currentUser.concurrentAgentLimit > initialLimit) {
        logger.info(`[verify-additional-agents] Webhook processed! User ${currentUser.id} limit updated from ${initialLimit} to ${currentUser.concurrentAgentLimit}`)
        break
      }
      
      // Wait before next check
      if (attempts < maxAttempts - 1) {
        await new Promise(resolve => setTimeout(resolve, 500))
      }
      attempts++
    }

    // Log whether we found the update or timed out
    if (currentUser.concurrentAgentLimit === initialLimit) {
      logger.warn(`[verify-additional-agents] Webhook not processed yet after ${attempts} attempts. Current limit still ${currentUser.concurrentAgentLimit}`)
    }

    return NextResponse.json({
      success: true,
      newLimit: currentUser.concurrentAgentLimit,
      quantity: quantity,
      message: currentUser.concurrentAgentLimit > initialLimit 
        ? `Successfully added ${quantity} additional agent${quantity !== 1 ? 's' : ''}. You can now run ${currentUser.concurrentAgentLimit} agents concurrently.`
        : `Processing your additional agents. Your subscription will be updated shortly.`,
      webhookProcessed: currentUser.concurrentAgentLimit > initialLimit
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