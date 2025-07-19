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
    console.log(`[getOnboardingPostsAndOrReplies] Fetching ${type} for agentId: ${agentId}`)

    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      console.error("[getOnboardingPostsAndOrReplies] Authentication failed:", error)
      return { data: null, error: "Not authenticated" }
    }

    // Validate agentId is provided
    if (!agentId) {
      console.error("[getOnboardingPostsAndOrReplies] Missing agentId")
      return { data: null, error: "Agent ID is required" }
    }

    console.log(
      `[getOnboardingPostsAndOrReplies] Querying for userId: ${user.id}, agentId: ${agentId}, type: ${type}`,
    )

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

    console.error(`[getOnboardingPostsAndOrReplies] Invalid type: ${type}`)
    return { data: null, error: "Invalid type" }
  } catch (error) {
    console.error("[getOnboardingPostsAndOrReplies] Database error:", error)
    return { data: null, error: "Failed to fetch display posts" }
  }
}
