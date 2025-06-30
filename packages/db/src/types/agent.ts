import { UUID } from "crypto"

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
  name: string
  content: {
    thought?: string

    /** The main text content visible to users */
    text?: string

    /** Optional actions to be performed */
    actions?: string[]

    /** Optional providers to use for context generation */
    providers?: string[]

    /** Optional source/origin of the content */
    source?: string

    /** URL of the original message/post (e.g. tweet URL, Discord message link) */
    url?: string

    /** UUID of parent message if this is a reply/thread */
    inReplyTo?: UUID

    /** Array of media attachments */
    attachments?: {
      id: string

      /** Media URL */
      url: string

      /** Media title */
      title: string

      /** Media source */
      source: string

      /** Media description */
      description: string

      /** Text content */
      text: string

      /** Content type */
      contentType?: string
    }

    /**
     * Additional dynamic properties
     * Use specific properties above instead of this when possible
     */
    [key: string]: unknown
  }
}
