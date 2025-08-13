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
        { error: "Authentication required. Please log in to purchase additional agents." },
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
        { error: "User profile not found. Please contact support." },
        { status: 404 }
      )
    }

    // Only pro users and pro trial users can purchase additional agents
    // Pro trial users have agentLimit of 10
    const isProOrProTrial = user.plan === "pro" || (user.plan === "trial" && user.agentLimit === 10)
    
    if (!isProOrProTrial) {
      return NextResponse.json(
        { error: "Additional agent slots are only available for Pro plan users." },
        { status: 400 }
      )
    }

    if (!ADDITIONAL_AGENT_PRICE_ID) {
      return NextResponse.json(
        { error: "Additional agent pricing not configured. Please contact support." },
        { status: 500 }
      )
    }

    const body = await request.json()
    const { quantity = 1 } = body

    if (quantity < 1 || quantity > 10) {
      return NextResponse.json(
        { error: "Invalid quantity. You can add between 1 and 10 agents." },
        { status: 400 }
      )
    }

    // Check current agent count to prevent exceeding limit
    const currentAgents = user.concurrentAgentLimit || 1
    const newTotal = currentAgents + quantity
    
    if (newTotal > 10) {
      return NextResponse.json(
        { error: `Cannot add ${quantity} agents. Maximum is 10 total (you have ${currentAgents}).` },
        { status: 400 }
      )
    }

    // Get the origin from the request headers
    const { headers } = request
    const origin = headers.get("origin") || process.env.NEXT_PUBLIC_APP_URL || ""

    // Create Stripe checkout session for additional agents
    const session = await stripe.checkout.sessions.create({
      customer: user.stripeCustomerId,
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          price: ADDITIONAL_AGENT_PRICE_ID,
          quantity: quantity,
        },
      ],
      success_url: `${origin}/dashboard/settings/subscription?additional_agents_success=true&quantity=${quantity}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/dashboard/settings/subscription?additional_agents_cancelled=true`,
      metadata: {
        userId: user.id,
        type: "additional_agents",
        quantity: quantity.toString(),
      },
      subscription_data: {
        metadata: {
          userId: user.id,
          type: "additional_agent",
          quantity: quantity.toString(),
        },
      },
    })

    if (!session.url) {
      return NextResponse.json(
        { error: "Failed to create checkout session. Please try again." },
        { status: 500 }
      )
    }

    return NextResponse.json({
      checkoutUrl: session.url,
      sessionId: session.id,
      message: "Checkout session created successfully"
    })

  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    
    logger.error("Additional agents checkout creation failed", {
      endpoint: "/api/stripe/additional-agents-checkout",
      method: "POST",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    })
    
    if (error instanceof Stripe.errors.StripeError) {
      return NextResponse.json(
        { error: `Stripe error: ${error.message}. Please check your payment method or contact support.` },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { error: "Failed to create checkout session. Please try again or contact support." },
      { status: 500 }
    )
  }
}