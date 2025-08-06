export type UserMediaReference = {
  id: string
  url: string
  mimeType?: string
  path?: string
}

export type Tweet = {
  id?: string
  text?: string
  hashtags: string[]
  mentions: { id: string; username?: string; name?: string }[]
  photos: { id: string; url: string; alt_text: string | undefined }[]
  videos: { id: string; preview: string; url?: string }[]
  urls: string[]
  thread: Tweet[]
  userId?: string
  username?: string
  userAvatar?: string
  userFollowers?: number
  likes?: number
  retweets?: number
  replies?: number
  views?: number
  conversationId?: string
  inReplyToStatusId?: string
  isReply?: boolean
  isRetweet?: boolean
  isQuoted?: boolean
  quotedStatusId?: string
  permanentUrl?: string
  timeParsed?: Date
  timestamp?: number
  poll?: {
    id: string
    options: { position: number; label: string; votes: number }[]
    duration_minutes?: number
    end_datetime?: string
    voting_status?: string
  } | null
}

export type TwitterPostContentText = {
  type: "text"
  text: string
}

export type TwitterPostContentFile = {
  type: "file"
  filename: string[]
  text: string
}

export type TwitterPostContentImage = {
  type: "image"
  url: string[]
  text: string
}

export type TwitterPostContentUrl = {
  type: "url"
  url: string[]
  text: string
}

export type TwitterPostContent =
  | TwitterPostContentText
  | TwitterPostContentFile
  | TwitterPostContentImage
  | TwitterPostContentUrl

export type TwitterSuccessData = {
  tweetId: string
  url?: string
  postedAt: Date
}

export type PostVariation = {
  post?: string
  reply?: string
  quote?: string
  thought: string
  style?: string
  objectives?: string[]
  lengthType?: "shorter" | "standard" | "longer"
}

export type TwitterPostData = {
  selectedVariationIndex: number | undefined
  type: "post"
  content: TwitterPostContent
  posted?: TwitterSuccessData
  variations?: PostVariation[]
  originalVersion?: PostVariation
  imageData?: UserMediaReference[]
  videoData?: UserMediaReference[]
}

export type TwitterReplyData = {
  type: "reply"
  content: string
  replyingTo: Tweet
  posted?: TwitterSuccessData
  variations?: PostVariation[]
  originalVersion?: PostVariation
  imageData?: UserMediaReference[]
  videoData?: UserMediaReference[]
}

export type TwitterQuoteData = {
  type: "quote"
  content: string
  quotedTweet: Tweet
  posted?: TwitterSuccessData
  variations?: PostVariation[]
  originalVersion?: PostVariation
  imageData?: UserMediaReference[]
  videoData?: UserMediaReference[]
}

export type TwitterLikeData = {
  type: "like"
  likedTweet: Tweet
  posted?: TwitterSuccessData
}

export type TwitterRepostData = {
  type: "repost"
  repostedTweet: Tweet
  posted?: TwitterSuccessData
}

export type TwitterActionData =
  | TwitterPostData
  | TwitterReplyData
  | TwitterQuoteData
  | TwitterLikeData
  | TwitterRepostData

export type TwitterAction = {
  client: "twitter"
} & TwitterActionData

export type LinkedInPostContentText = {
  type: "text"
  text: string
  imageData?: UserMediaReference[]
  videoData?: UserMediaReference[]
}

export type LinkedInPostContentImage = {
  type: "image"
  url: string[]
  text: string
}

export type LinkedInPostContent = LinkedInPostContentText | LinkedInPostContentImage

export type LinkedInPostData = {
  type: "post"
  content: LinkedInPostContent
  url?: string
  variations?: PostVariation[]
  originalVersion?: PostVariation
  imageData?: UserMediaReference[]
  videoData?: UserMediaReference[]
}

export type LinkedInActionData = LinkedInPostData

export type LinkedInAction = {
  client: "linkedin"
} & LinkedInActionData

export type Action = TwitterAction | LinkedInAction
