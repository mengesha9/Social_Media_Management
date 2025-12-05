import { getUserInfo } from "@/fetches/user/getUserInfo"
import { actionsTable, db } from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const createOneOffSchema = z.object({
  agentId: z.string().uuid(),
  content: z.string().min(1).max(280),
  scheduledAt: z.string().datetime(),
})

export async function POST(request: NextRequest) {
  try {
    const { data: user, error: userError } = await getUserInfo()

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validated = createOneOffSchema.parse(body)

    // Verify the agent belongs to the user
    const agent = await db.query.agentsTable.findFirst({
      where: (agents, { and, eq }) =>
        and(eq(agents.id, validated.agentId), eq(agents.userId, user.id)),
    })

    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 })
    }

    // Create the scheduled action
    const [action] = await db
      .insert(actionsTable)
      .values({
        agentId: validated.agentId,
        type: "post" as const,
        status: "scheduled" as const,
        postAt: new Date(validated.scheduledAt),
        data:
          agent.client === "linkedin"
            ? {
                client: "linkedin",
                type: "post",
                content: {
                  type: "text",
                  text: validated.content,
                },
                selectedIndex: 0,
                variations: [
                  {
                    content: validated.content,
                    thought: "Manual scheduled post",
                    isOriginal: true,
                  },
                ],
              }
            : {
                client: "twitter",
                type: "post",
                content: {
                  type: "text",
                  text: validated.content,
                },
                selectedIndex: 0,
                variations: [
                  {
                    content: validated.content,
                    thought: "Manual scheduled post",
                    isOriginal: true,
                  },
                ],
              },
        client: agent.client || "twitter",
      })
      .returning()

    return NextResponse.json({ data: action })
  } catch (error) {
    logger.error("POST /api/actions/create-one-off - Error creating one-off post:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.issues },
        { status: 400 },
      )
    }

    return NextResponse.json({ error: "Failed to create scheduled post" }, { status: 500 })
  }
}
