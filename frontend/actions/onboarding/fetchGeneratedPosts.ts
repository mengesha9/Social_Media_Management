"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, postFeedbackTable, postFeedbackDisplayTable, eq, and } from "@squib/db"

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

type GeneratedDisplayPost = {
  id: string
  adjective: string
  topic: string
  post: string
  thought: string
  replyingTo?: string
}

// New function to fetch display posts (for initial curation view)
export async function fetchDisplayPosts(type: "post" | "reply", characterId?: string) {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { data: null, error: "Not authenticated" }
    }

    // Build the where conditions
    const whereConditions = [
      eq(postFeedbackDisplayTable.userId, user.id),
      eq(postFeedbackDisplayTable.type, type),
    ]

    // If characterId is provided, filter by it to get posts for specific agent
    if (characterId) {
      whereConditions.push(eq(postFeedbackDisplayTable.characterId, characterId))
    }

    // Fetch posts from postFeedbackDisplayTable
    const displayItems = await db.query.postFeedbackDisplayTable.findMany({
      where: and(...whereConditions),
    })

    // Transform database results into the expected format
    const grouped: { [key: string]: GeneratedDisplayPost[] } = {}

    displayItems.forEach((item) => {
      if (!grouped[item.topic]) {
        grouped[item.topic] = []
      }

      grouped[item.topic].push({
        id: item.id,
        adjective: item.selectedAdjective,
        topic: item.topic,
        post: item.post,
        thought: item.thought,
        ...(type === "reply" && { replyingTo: item.replyingTo || undefined }),
      })
    })

    return { data: grouped, error: null }
  } catch (error) {
    console.error("Error fetching display posts:", error)
    return { data: null, error: "Failed to fetch display posts" }
  }
}

// Existing function for fetching user feedback posts (for post-feedback review)
export async function fetchGeneratedPosts(type: "post" | "reply") {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { data: null, error: "Not authenticated" }
    }

    // Fetch posts from database
    const feedbackItems = await db.query.postFeedbackTable.findMany({
      where: and(eq(postFeedbackTable.userId, user.id), eq(postFeedbackTable.type, type)),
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
