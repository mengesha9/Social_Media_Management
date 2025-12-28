export function transformActionToCalendarEvent(action: {
  id: string
  postAt: Date | null
  type: string
  data: any
  agentId: string
  client?: string | null
}): {
  id: string
  title: string
  startTime: Date
  endTime: Date
  type: "post" | "reply" | "quote" | "repost" | "like" | "comment" | "upvote" | "downvote"
  agentId: string
  platform?: "twitter" | "instagram" | "linkedin" | "reddit"
} | null {
  if (!action.postAt) return null

  const data = action.data as any

  let title = ""
  switch (action.type as string) {
    case "post":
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
    endTime: new Date(action.postAt.getTime() + 15 * 60 * 1000),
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
    platform: action.client as "twitter" | "instagram" | "linkedin" | "reddit" | undefined,
  }
}
