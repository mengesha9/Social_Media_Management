export type ActionMetadata = {
  postContent?: string
  replyContent?: string
  tweet: Tweet
}

export type Tweet = {
  bookmarkCount?: number
  conversationId?: string
  hashtags: string[]
  html?: string
  id?: string
  inReplyToStatus?: Tweet
  inReplyToStatusId?: string
  isQuoted?: boolean
  isPin?: boolean
  isReply?: boolean
  isRetweet?: boolean
  isSelfThread?: boolean
  language?: string
  likes?: number
  name?: string
  mentions: {
    id: string
    username?: string
    name?: string
  }[]
  permanentUrl?: string
  photos: { id: string; url: string; alt_text: string | undefined }[]
  place?: {
    id?: string
    place_type?: string
    name?: string
    full_name?: string
    country_code?: string
    country?: string
    bounding_box?: {
      type?: string
      coordinates?: number[][][]
    }
  }
  quotedStatus?: Tweet
  quotedStatusId?: string
  quotes?: number
  replies?: number
  retweets?: number
  retweetedStatus?: Tweet
  retweetedStatusId?: string
  text?: string
  thread: Tweet[]
  timeParsed?: Date
  timestamp?: number
  urls: string[]
  userId?: string
  username?: string
  videos: { id: string; preview: string; url?: string }[]
  views?: number
  sensitiveContent?: boolean
  poll?: {
    id: string
    options: {
      position: number
      label: string
      votes: number
    }[]
    duration_minutes?: number
    end_datetime?: string
    voting_status?: string
  } | null
}

export type AgentFrequencyLimit = {
  min: number
  max: number
}

export type AgentAuthData = {
  username: string
  password: string
  email: string
}

export type MessageExample = {
  user: string
  content: {
    text: string
  }
}
