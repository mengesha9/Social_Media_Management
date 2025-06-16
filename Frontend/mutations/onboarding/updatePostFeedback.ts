"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"

import { db, postFeedbackTable, sql } from "@squib/db"

type GeneratedFeedback = {
  adjectiveExamples: string[]
  selectedAdjective: string
  topic: string
  post: string
  thought: string
  type: "post" | "reply"
  approved: boolean | null
  feedback: string | null
}[][]

export const updatePostFeedback = async (
  postFeedback: GeneratedFeedback,
  type: "post" | "reply"
) => {
  const { data: user, error } = await getUserInfo()
  if (error || !user) {
    return { data: null, error: "Not logged in" }
  }

  const feedbackFlattened = Object.values(postFeedback)
    .flat()
    .map((post) => ({
      userId: user.id,
      type,
      post: post.post,
      thought: post.thought,
      adjectiveExamples: post.adjectiveExamples,
      selectedAdjective: post.selectedAdjective,
      topic: post.topic,
      wasApproved: post.approved as boolean,
      feedback: post.feedback as string,
    }))

  try {
    await db
      .insert(postFeedbackTable)
      .values(feedbackFlattened)
      .onConflictDoUpdate({
        target: [postFeedbackTable.id],
        set: {
          wasApproved: sql`excluded.was_approved`,
          feedback: sql`excluded.feedback`,
        },
      })
    return { data: true, error: null }
  } catch (error) {
    return { data: null, error: "Error updating post feedback" }
  }
}
