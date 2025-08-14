import { NextResponse } from "next/server"
import Stripe from "stripe"
import { db, usersTable, eq } from "@squib/db"
import logger from "@squib/logger"
import { getUserInfo } from "@/fetches/user/getUserInfo"

const stripe = new Stripe(process.env.STRIPE_SK!)
const ADDITIONAL_AGENT_PRICE_ID = process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID

export async function POST(request: Request) {
  try {
    const {data, error} = await getUserInfo()
    
    if (error || !data) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      )
    }

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, data.id))
      .limit(1)

    if (!user) {
      return NextResponse.json(
        { error: "User profile not found." },
        { status: 404 }
      )
    }

    // Pro users and pro trial users (with agentLimit 10) can manage additional agents
    const isProOrProTrial = user.plan === "pro" || (user.plan === "trial" && user.agentLimit === 10)
    
    if (!isProOrProTrial) {
      return NextResponse.json(
        { error: "Only Pro plan users can manage additional agents." },
        { status: 400 }
      )
    }

    const body = await request.json()
    const { quantity = 1 } = body

    if (quantity < 1) {
      return NextResponse.json(
        { error: "Invalid quantity." },
        { status: 400 }
      )
    }

    // Get active subscriptions for the customer
    const subscriptions = await stripe.subscriptions.list({
      customer: user.stripeCustomerId,
      status: "active",
    })

    // Find subscription items for additional agents and track which subscription they belong to
    const additionalAgentItems: Array<{
      item: Stripe.SubscriptionItem
      subscription: Stripe.Subscription
      isOnlyItem: boolean
    }> = []
    
    for (const subscription of subscriptions.data) {
      const agentItems = subscription.items.data.filter(
        item => item.price.id === ADDITIONAL_AGENT_PRICE_ID
      )
      
      for (const item of agentItems) {
        additionalAgentItems.push({
          item,
          subscription,
          isOnlyItem: subscription.items.data.length === 1
        })
      }
    }

    if (additionalAgentItems.length === 0) {
      return NextResponse.json(
        { error: "No additional agent subscriptions found." },
        { status: 404 }
      )
    }

    // Sort by created date to cancel the most recent ones first
    additionalAgentItems.sort((a, b) => b.item.created - a.item.created)

    let remainingToCancel = quantity
    const cancelledItems = []

    // Cancel the requested quantity of subscriptions
    for (const { item, subscription, isOnlyItem } of additionalAgentItems) {
      if (remainingToCancel <= 0) break

      const currentQuantity = item.quantity || 1
      
      if (currentQuantity <= remainingToCancel) {
        if (isOnlyItem) {
          // If this is the only item in the subscription, cancel the entire subscription
          await stripe.subscriptions.update(subscription.id, {
            cancel_at_period_end: true,
          })
          
          remainingToCancel -= currentQuantity
          cancelledItems.push({
            itemId: item.id,
            subscriptionId: subscription.id,
            quantity: currentQuantity,
            action: 'subscription_cancelled_at_period_end'
          })
        } else {
          // Safe to delete the item as there are other items in the subscription
          await stripe.subscriptionItems.del(item.id, {
            proration_behavior: 'create_prorations',
          })
          
          remainingToCancel -= currentQuantity
          cancelledItems.push({
            itemId: item.id,
            quantity: currentQuantity,
            action: 'deleted'
          })
        }
      } else {
        // Reduce quantity
        const newQuantity = currentQuantity - remainingToCancel
        
        await stripe.subscriptionItems.update(item.id, {
          quantity: newQuantity,
          proration_behavior: 'create_prorations',
        })
        
        cancelledItems.push({
          itemId: item.id,
          quantity: remainingToCancel,
          action: 'reduced',
          newQuantity
        })
        
        remainingToCancel = 0
      }
    }

    const totalCancelled = quantity - remainingToCancel

    if (totalCancelled === 0) {
      return NextResponse.json(
        { error: "No agents were cancelled." },
        { status: 400 }
      )
    }

    // Update the database immediately to reflect the cancellation
    const newLimit = Math.max(1, (user.concurrentAgentLimit || 1) - totalCancelled)
    
    const [updatedUser] = await db
      .update(usersTable)
      .set({
        concurrentAgentLimit: newLimit,
      })
      .where(eq(usersTable.id, user.id))
      .returning({ 
        id: usersTable.id, 
        concurrentAgentLimit: usersTable.concurrentAgentLimit 
      })

    if (!updatedUser) {
      logger.error("Failed to update user concurrent agent limit after cancellation")
    }

    logger.info("Additional agents cancelled", {
      userId: user.id,
      quantityRequested: quantity,
      quantityCancelled: totalCancelled,
      previousLimit: user.concurrentAgentLimit,
      newLimit: updatedUser?.concurrentAgentLimit || newLimit,
      cancelledItems
    })

    return NextResponse.json({
      success: true,
      quantityCancelled: totalCancelled,
      newConcurrentLimit: updatedUser?.concurrentAgentLimit || newLimit,
      message: `Successfully removed ${totalCancelled} agent${totalCancelled > 1 ? 's' : ''}. You can now run ${updatedUser?.concurrentAgentLimit || newLimit} agent${(updatedUser?.concurrentAgentLimit || newLimit) !== 1 ? 's' : ''} concurrently.`
    })

  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    
    logger.error("Cancel additional agents failed", {
      endpoint: "/api/stripe/cancel-additional-agents",
      method: "POST",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    })
    
    if (error instanceof Stripe.errors.StripeError) {
      return NextResponse.json(
        { error: `Stripe error: ${error.message}` },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { error: "Failed to cancel agents. Please try again or contact support." },
      { status: 500 }
    )
  }
}