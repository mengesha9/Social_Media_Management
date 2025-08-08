import "server-only"

import { db, usersTable, eq, postFeedbackDisplayTable, inArray } from "@squib/db"

export async function getUserAgentsByEmail(email: string) {
  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.email, email),
      with: {
        agents: {
          with: {
            character: {
              columns: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    })

    if (!user) {
      return {
        data: null,
        error: null,
        accountExists: false,
      }
    }

    // Check for feedback data for each agent
    let agentsWithFeedbackStatus = user.agents
    if (user.agents.length > 0) {
      const agentIds = user.agents.map(agent => agent.id)
      
      const feedbackRecords = await db
        .select({
          agentId: postFeedbackDisplayTable.agentId,
        })
        .from(postFeedbackDisplayTable)
        .where(inArray(postFeedbackDisplayTable.agentId, agentIds))
        .groupBy(postFeedbackDisplayTable.agentId)
      
      const feedbackStatusMap = feedbackRecords.reduce((acc, record) => {
        acc[record.agentId] = true
        return acc
      }, {} as Record<string, boolean>)
      
      agentsWithFeedbackStatus = user.agents.map(agent => ({
        ...agent,
        hasFeedbackData: feedbackStatusMap[agent.id] || false,
      }))
    }

    return {
      data: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        stripeCustomerId: user.stripeCustomerId,
        createdAt: user.createdAt,
        plan: user.plan,
        agents: agentsWithFeedbackStatus,
      },
      error: null,
      accountExists: true,
    }
  } catch (error) {
    console.error("Error fetching user agents by email:", error)
    return {
      data: null,
      error: "Failed to fetch user data",
      accountExists: false,
    }
  }
}