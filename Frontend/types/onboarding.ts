export type PostTempActionInfo = {
  id: string
  agentId: string
  client: string
  type: string
  status: string
  data: { postContent: string }
  createdAt: Date
  updatedAt: Date
  postAt: Date | null
  rejectionReason: string | null
}

export type ReplyTempActionInfo = {
  id: string
  agentId: string
  client: string
  type: string
  status: string
  data: {
    replyContent: string
    tweet: {
      username: string
      text: string
    }
  }
  createdAt: Date
  updatedAt: Date
  postAt: Date | null
  rejectionReason: string | null
}
