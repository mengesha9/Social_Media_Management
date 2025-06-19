import CurationClient, {
  GeneratedReplies,
  GeneratedPosts,
} from "@/features/agent-onboarding/curation/curation-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  and,
  charactersTable,
  db,
  desc,
  eq,
  TEMP_postFeedbackDisplayTable,
} from "@squib/db"
import { notFound } from "next/navigation"

const checkIfCharacterExists = async (userId: string) => {
  const character = await db.query.charactersTable.findFirst({
    where: eq(charactersTable.userId, userId),
  })
  if (!character) {
    return false
  }
  return true
}

export default async function page() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    console.error(error)
    return <div>User error: {error}</div>
  }
  if (user.metadata.pending_access !== 2) {
    return notFound()
  }
  const characterExists = await checkIfCharacterExists(user.id)
  if (!characterExists) {
    return <div>Character has not been created</div>
  }

  const posts = await db.query.TEMP_postFeedbackDisplayTable.findMany({
    where: and(
      eq(TEMP_postFeedbackDisplayTable.userId, user.id),
      eq(TEMP_postFeedbackDisplayTable.type, "post")
    ),
    limit: 45,
    orderBy: desc(TEMP_postFeedbackDisplayTable.createdAt),
  })
  const replies = await db.query.TEMP_postFeedbackDisplayTable.findMany({
    where: and(
      eq(TEMP_postFeedbackDisplayTable.userId, user.id),
      eq(TEMP_postFeedbackDisplayTable.type, "reply")
    ),
    limit: 45,
    orderBy: desc(TEMP_postFeedbackDisplayTable.createdAt),
  })

  if (replies.length === 0) {
    return <div>No replies found</div>
  }
  if (posts.length === 0) {
    return <div>No posts found</div>
  }

  // make a 2d array of for posts, with 6 items in each array
  const postsByTopic = posts.reduce((acc, post, index) => {
    if (index % 6 === 0) {
      acc.push([])
    }
    acc[acc.length - 1].push({
      ...post,
      type: "post",
      feedback: null as string | null,
      approved: null as boolean | null,
    })
    return acc
  }, [] as GeneratedPosts[])

  const repliesByTopic = replies.reduce((acc, reply, index) => {
    if (index % 3 === 0) {
      acc.push([])
    }
    acc[acc.length - 1].push({
      ...reply,
      type: "reply",
      replyingTo: reply.replyingTo || "",
      feedback: null as string | null,
      approved: null as boolean | null,
    })
    return acc
  }, [] as GeneratedReplies[])

  return <CurationClient posts={postsByTopic} replies={repliesByTopic} />
}
