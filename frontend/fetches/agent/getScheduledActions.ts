import { actionsTable, and, db, eq, gte, lte, or } from "@squib/db"
import { addDays, endOfDay, startOfDay } from "date-fns"

export async function getScheduledActions(userId: string, startDate: Date, endDate?: Date) {
  try {
    // If no end date provided, get actions for 30 days from start date
    const finalEndDate = endDate || addDays(startDate, 30)

    // Get all agents for the user first
    const userAgents = await db.query.agentsTable.findMany({
      where: (agents, { eq }) => eq(agents.userId, userId),
      columns: {
        id: true,
      },
    })

    if (userAgents.length === 0) {
      return { data: [], error: null }
    }

    const agentIds = userAgents.map((agent) => agent.id)

    // Get scheduled actions for all user's agents
    const scheduledActions = await db.query.actionsTable.findMany({
      where: and(
        or(...agentIds.map((agentId) => eq(actionsTable.agentId, agentId))),
        eq(actionsTable.status, "scheduled"),
        gte(actionsTable.postAt, startOfDay(startDate)),
        lte(actionsTable.postAt, endOfDay(finalEndDate)),
      ),
      orderBy: (actions, { asc }) => [asc(actions.postAt)],
    })

    return { data: scheduledActions, error: null }
  } catch (error) {
    return { data: null, error: "Failed to fetch scheduled actions" }
  }
}

// Helper function to transform action to calendar event
export function transformActionToCalendarEvent(action: typeof actionsTable.$inferSelect) {
  if (!action.postAt) return null

  const data = action.data as any

  // Generate title based on action type
  let title = ""
  switch (action.type as string) {
    case "post":
      // Handle Reddit posts with titles
      if (data.title) {
        title = data.title.length > 30 ? data.title.substring(0, 30) + "..." : data.title
      } else if (data.content?.text) {
        title =
          data.content.text.length > 30
            ? data.content.text.substring(0, 30) + "..."
            : data.content.text
      } else if (typeof data.content === "string") {
        title = data.content.length > 30 ? data.content.substring(0, 30) + "..." : data.content
      } else {
        title = "Scheduled Post"
      }
      break
    case "reply":
      title = "Reply"
      break
    case "quote":
      title = "Quote"
      break
    case "repost":
      title = "Repost"
      break
    case "like":
      title = "Like"
      break
    case "comment":
      title = "Comment"
      break
    case "upvote":
      title = "Upvote"
      break
    case "downvote":
      title = "Downvote"
      break
    default:
      title = "Scheduled Action"
  }

  return {
    id: action.id,
    title,
    startTime: action.postAt,
    endTime: new Date(action.postAt.getTime() + 15 * 60 * 1000), // 15 minutes block
    type: action.type as
      | "post"
      | "reply"
      | "quote"
      | "repost"
      | "like"
      | "comment"
      | "upvote"
      | "downvote",
    agentId: action.agentId,
    platform: action.client as "twitter" | "instagram" | "linkedin" | "reddit",
  }
}
