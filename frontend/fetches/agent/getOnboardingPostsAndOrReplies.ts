"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, postFeedbackDisplayTable, eq, and, or } from "@squib/db"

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
  characterId: string,
) {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { data: null, error: "Not authenticated" }
    }

    if (type === "post") {
      const generatePosts = await db.query.postFeedbackDisplayTable.findMany({
        where: and(
          eq(postFeedbackDisplayTable.userId, user.id),
          eq(postFeedbackDisplayTable.type, type),
          eq(postFeedbackDisplayTable.characterId, characterId),
        ),
      })
      return { data: generatePosts, error: null }
    } else if (type === "reply") {
      const generateReplies = await db.query.postFeedbackDisplayTable.findMany({
        where: and(
          eq(postFeedbackDisplayTable.userId, user.id),
          eq(postFeedbackDisplayTable.type, type),
          eq(postFeedbackDisplayTable.characterId, characterId),
        ),
      })
      return { data: generateReplies, error: null }
    } else if (type === "all") {
      const getPostsAndReplies = await db.query.postFeedbackDisplayTable.findMany({
        where: and(
          eq(postFeedbackDisplayTable.userId, user.id),
          eq(postFeedbackDisplayTable.characterId, characterId),
        ),
      })
      return { data: getPostsAndReplies, error: null }
    }

    return { data: null, error: "Invalid type" }
  } catch (error) {
    console.error("Error fetching display posts:", error)
    return { data: null, error: "Failed to fetch display posts" }
  }
}
