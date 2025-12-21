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
  language?: string
  poll?: {
    id: string
    options: { position: number; label: string; votes: number }[]
    duration_minutes?: number
    end_datetime?: string
    voting_status?: string
  } | null
}

export type KnowledgeCitation = {
  marker: string
  sourceName: string
  documentId?: string
  sourceSlug?: string
  snippet?: string
}

export type ArticleMetadata = {
  url: string
  title: string
  publishedAt?: string
  domain?: string
  summary?: string
}

export type ToneMetadata = {
  label: string
  description: string
  attributes: {
    formality: number
    emotion: number
    directness: number
    complexity: number
  }
  vocabularyHints: string[]
  syntaxPreference: string
  emojiPreference: "none" | "minimal" | "moderate"
}

export type TwitterPostContentText = {
  type: "text"
  text: string
  knowledgeCitations?: KnowledgeCitation[]
}

export type TwitterPostContentFile = {
  type: "file"
  filename: string[]
  text: string
  knowledgeCitations?: KnowledgeCitation[]
}

export type TwitterPostContentImage = {
  type: "image"
  url: string[]
  text: string
  knowledgeCitations?: KnowledgeCitation[]
}

export type TwitterPostContentUrl = {
  type: "url"
  url: string[]
  text: string
  knowledgeCitations?: KnowledgeCitation[]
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
  content: string
  thought: string
  tone?: ToneMetadata
  style?: string
  objectives?: string[]
  lengthType?: "shorter" | "standard" | "longer"
  isOriginal?: boolean
  imageData?: Array<{ id: string; url: string }>
  knowledgeCitations?: KnowledgeCitation[]
}

export type TwitterPostData = {
  selectedIndex: number
  type: "post"
  content: TwitterPostContent
  posted?: TwitterSuccessData
  variations: PostVariation[]
  imageData?: UserMediaReference[]
  videoData?: UserMediaReference[]
  memoryId?: string
  articleMetadata?: ArticleMetadata
}

export type TwitterReplyData = {
  selectedIndex: number
  type: "reply"
  content: string
  replyingTo: Tweet
  posted?: TwitterSuccessData
  variations: PostVariation[]
  imageData?: UserMediaReference[]
  videoData?: UserMediaReference[]
}

export type TwitterQuoteData = {
  selectedIndex: number
  type: "quote"
  content: string
  quotedTweet: Tweet
  posted?: TwitterSuccessData
  variations: PostVariation[]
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

export type TwitterDMData = {
  type: "dm"
  recipientHandle: string
  recipientUserId?: string
  message: string
  listId?: string
  targetId?: string
  posted?: TwitterSuccessData
  variations?: PostVariation[]
  selectedIndex?: number
}

export type TwitterActionData =
  | TwitterPostData
  | TwitterReplyData
  | TwitterQuoteData
  | TwitterLikeData
  | TwitterRepostData
  | TwitterDMData

export type TwitterAction = {
  client: "twitter"
} & TwitterActionData

export type LinkedInPostContentText = {
  type: "text"
  text: string
  imageData?: UserMediaReference[]
  videoData?: UserMediaReference[]
  knowledgeCitations?: KnowledgeCitation[]
}

export type LinkedInPostContentImage = {
  type: "image"
  url: string[]
  text: string
  knowledgeCitations?: KnowledgeCitation[]
}

export type LinkedInPostContent = LinkedInPostContentText | LinkedInPostContentImage

export type LinkedInSuccessData = {
  id: string
  url?: string
  text?: string
  postedAt?: Date
}

export type LinkedInPostData = {
  selectedIndex: number
  type: "post"
  content: LinkedInPostContent
  url?: string
  posted?: LinkedInSuccessData
  variations: PostVariation[]
  imageData?: UserMediaReference[]
  videoData?: UserMediaReference[]
  memoryId?: string
  articleMetadata?: ArticleMetadata
}

export type LinkedInPost = {
  id: string
  content: string
  authorId: string
  authorName: string
  authorTitle: string
  authorUrl?: string
  postId?: string
  postedAt: Date
}

export type LinkedInLikeData = {
  type: "like"
  postId: string
  post: LinkedInPost
  reasoning: string
  url?: string
  posted?: LinkedInSuccessData
  isCommunityEngagement?: boolean
}

export type LinkedInReplyData = {
  selectedIndex: number
  type: "reply"
  content: string
  postId: string
  post: LinkedInPost
  reasoning: string
  posted?: LinkedInSuccessData
  variations: PostVariation[]
  originalVersion?: PostVariation
  thought?: string
  url?: string
}

export type LinkedInRepostData = {
  type: "repost"
  postId: string
  post: LinkedInPost
  reasoning: string
  posted?: LinkedInSuccessData
  commentary?: string
  url?: string
}

export type LinkedInActionData =
  | LinkedInPostData
  | LinkedInLikeData
  | LinkedInReplyData
  | LinkedInRepostData

export type LinkedInAction = {
  client: "linkedin"
} & LinkedInActionData

export type RedditPost = {
  id: string
  title: string
  content?: string
  subreddit: string
  author: string
  score: number
  numComments: number
  url?: string
}

export type RedditComment = {
  id: string
  content: string
  author: string
  score: number
  parentId: string
}

export type RedditPostData = {
  type: "post"
  subreddit: string
  title: string
  content?: string
  url?: string
  postType: "text" | "link"
  variations?: PostVariation[]
  selectedIndex?: number
  flairId?: string
  flairText?: string
  articleMetadata?: ArticleMetadata
}

export type RedditCommentData = {
  type: "comment"
  subreddit: string
  parentId: string
  content: string
  parentPost?: RedditPost
  variations?: PostVariation[]
  selectedIndex?: number
}

export type RedditUpvoteData = {
  type: "upvote"
  subreddit: string
  targetId: string
  targetType: "post" | "comment"
  targetPost?: RedditPost
  targetComment?: RedditComment
}

export type RedditDownvoteData = {
  type: "downvote"
  subreddit: string
  targetId: string
  targetType: "post" | "comment"
  targetPost?: RedditPost
  targetComment?: RedditComment
}

export type RedditActionData =
  | RedditPostData
  | RedditCommentData
  | RedditUpvoteData
  | RedditDownvoteData

export type RedditAction = {
  client: "reddit"
} & RedditActionData

export type Action = TwitterAction | LinkedInAction | RedditAction
