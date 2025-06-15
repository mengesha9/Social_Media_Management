"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, postFeedbackTable, eq, and } from "@squib/db"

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

export async function fetchGeneratedPosts(type: "post" | "reply") {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { data: null, error: "Not authenticated" }
    }

    // Fetch posts from database
    const feedbackItems = await db.query.postFeedbackTable.findMany({
      where: and(
        eq(postFeedbackTable.userId, user.id),
        eq(postFeedbackTable.type, type)
      ),
    })

    // Transform database results into the expected format
    const grouped: GeneratedFeedback = {}

    feedbackItems.forEach((item) => {
      if (!grouped[item.topic]) {
        grouped[item.topic] = []
      }

      grouped[item.topic].push({
        id: item.id,
        adjective: item.adjective,
        topic: item.topic,
        style: item.style as { post: string[]; all: string[] },
        post: item.post,
        thought: item.thought,
        approved: item.wasApproved,
        feedback: item.feedback,
        ...(type === "reply" && { replyingTo: item.replyingTo || undefined }),
      })
    })

    return { data: grouped, error: null }
  } catch (error) {
    console.error("Error fetching generated post feedback:", error)
    return { data: null, error: "Failed to fetch generated posts" }
  }
}
