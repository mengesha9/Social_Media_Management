import { db, eq, flowgladCheckoutsTable } from "@squib/db"
import { NextResponse } from "next/server"

type StartRequest = {
  action: "start"
  nonce: string
  sessionId: string
  userId: string
}

type VerifyRequest = {
  action: "verify"
  nonce: string
}

type CompleteRequest = {
  action: "complete"
  nonce: string
  agentId: string
}

type CheckoutRequest = StartRequest | VerifyRequest | CompleteRequest

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CheckoutRequest

    if (!body?.nonce) {
      return NextResponse.json({ error: "Missing checkout nonce" }, { status: 400 })
    }

    if (body.action === "start") {
      if (!body.sessionId || !body.userId) {
        return NextResponse.json({ error: "Missing sessionId or userId" }, { status: 400 })
      }

      try {
        await db
          .insert(flowgladCheckoutsTable)
          .values({
            flowgladCheckoutSessionId: body.sessionId,
            userId: body.userId,
            nonce: body.nonce,
          })
          .onConflictDoNothing()
      } catch (error) {
        console.error("Failed to record checkout session", error)
        return NextResponse.json({ error: "Failed to record checkout" }, { status: 500 })
      }

      return NextResponse.json({ status: "recorded" as const }, { status: 201 })
    }

    const checkoutRecord =
      (await db.query.flowgladCheckoutsTable.findFirst({
        where: eq(flowgladCheckoutsTable.nonce, body.nonce),
      })) ?? null

    if (!checkoutRecord) {
      return NextResponse.json({ status: "missing" as const }, { status: 200 })
    }

    if (body.action === "verify") {
      if (!checkoutRecord.checkoutSucceeded) {
        await db
          .update(flowgladCheckoutsTable)
          .set({ checkoutSucceeded: true })
          .where(eq(flowgladCheckoutsTable.id, checkoutRecord.id))
      }

      if (checkoutRecord.agentCreated && checkoutRecord.agentId) {
        return NextResponse.json(
          {
            status: "already_completed" as const,
            agentId: checkoutRecord.agentId,
          },
          { status: 200 },
        )
      }

      return NextResponse.json(
        {
          status: "pending" as const,
        },
        { status: 200 },
      )
    }

    if (body.action === "complete") {
      if (!body.agentId) {
        return NextResponse.json({ error: "Missing agentId" }, { status: 400 })
      }

      await db
        .update(flowgladCheckoutsTable)
        .set({
          agentId: body.agentId,
          agentCreated: true,
        })
        .where(eq(flowgladCheckoutsTable.id, checkoutRecord.id))

      return NextResponse.json(
        {
          status: "completed" as const,
        },
        { status: 200 },
      )
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 })
  } catch (error) {
    console.error("Failed to process checkout action", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
