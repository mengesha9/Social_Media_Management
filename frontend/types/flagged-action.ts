export type FlaggedActionRecord = {
  id: string
  agentId: string
  agentName: string | null
  agentClient: "twitter" | "linkedin" | "reddit"
  status: "flagged"
  type: "post" | "reply" | "quote" | "like" | "repost" | "comment" | "upvote" | "downvote" | "dm"
  createdAt: string
  updatedAt: string
  flaggedAt: string | null
  flagReason: string | null
  data: any
  flaggedBy: {
    id: string
    fullName: string | null
    email: string | null
  } | null
  agentOwner: {
    id: string
    fullName: string | null
    email: string | null
  } | null
}
