"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { v4 as uuidv4 } from "uuid"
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
      id: `${post.post}-${post.thought}-${uuidv4()}`,
      userId: user.id,
      type,
      // @ts-ignore
      replyingTo: type === "reply" ? post.replyingTo : null,
      post: post.post,
      thought: post.thought,
      adjective: post.selectedAdjective,
      topic: post.topic,
      style: {
        post: post.adjectiveExamples,
        all: post.adjectiveExamples,
      },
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
