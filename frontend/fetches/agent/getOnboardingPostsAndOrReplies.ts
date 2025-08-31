"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, postFeedbackDisplayTable, agentsTable, eq, and, or } from "@squib/db"

type GeneratedFeedback = {
  [key: string]: {
    adjective: string
    topic: string
    style: {
      post: string[]
      all: string[]
    }
    post: string
    thought: string
    id: string
    approved: boolean | null
    feedback: string | null
    replyingTo?: string
  }[]
}

export async function fetchOnboardingPostsAndOrReplies(
  type: "post" | "reply" | "all",
  agentId: string,
) {
  try {

    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { data: null, error: "Not authenticated" }
    }

    // Validate agentId is provided
    if (!agentId) {
      return { data: null, error: "Agent ID is required" }
    }

    if (type === "post") {
      const generatePosts = await db.query.postFeedbackDisplayTable.findMany({
        where: and(
          eq(postFeedbackDisplayTable.userId, user.id),
          eq(postFeedbackDisplayTable.type, "post"),
          eq(postFeedbackDisplayTable.agentId, agentId),
        ),
      })
      return { data: generatePosts, error: null }
    } else if (type === "reply") {
      const generateReplies = await db.query.postFeedbackDisplayTable.findMany({
        where: and(
          eq(postFeedbackDisplayTable.userId, user.id),
          eq(postFeedbackDisplayTable.type, "reply"),
          eq(postFeedbackDisplayTable.agentId, agentId),
        ),
      })
      return { data: generateReplies, error: null }
    } else if (type === "all") {
      const getPostsAndReplies = await db.query.postFeedbackDisplayTable.findMany({
        where: and(
          eq(postFeedbackDisplayTable.userId, user.id),
          eq(postFeedbackDisplayTable.agentId, agentId),
          or(eq(postFeedbackDisplayTable.type, "reply"), eq(postFeedbackDisplayTable.type, "post")),
        ),
      })
      return { data: getPostsAndReplies, error: null }
    }

    return { data: null, error: "Invalid type" }
  } catch (error) {
    return { data: null, error: "Failed to fetch display posts" }
  }
}
