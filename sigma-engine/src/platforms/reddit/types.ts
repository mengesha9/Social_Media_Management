export interface RedditEngagementContext {
  subreddit: string
  postId: string
  postTitle: string
  postContent?: string
  postUrl?: string
  postScore: number
  postAuthor: string
  commentCount: number
  isNSFW: boolean
  isSpoiler: boolean
  subredditRules?: any[]
}

export interface RedditEngagementDecision {
  shouldEngage: boolean
  engagementType: "comment" | "upvote" | "downvote" | "skip"
  reason: string
  confidence: number
  responseContent?: string
}

export interface RedditPostDecision {
  shouldPost: boolean
  subreddit: string
  title: string
  content?: string
  url?: string
  postType: "text" | "link"
  reason: string
  confidence: number
  articleMetadata?: {
    url: string
    title: string
    publishedAt?: string
    domain?: string
    summary?: string
  }
}

interface RedditMemoryContext {
  subreddit: string
  postId?: string
  commentId?: string
  interactionType: "post" | "comment" | "upvote" | "downvote"
  content?: string
  timestamp: Date
}

interface SubredditMetrics {
  subreddit: string
  totalPosts: number
  totalComments: number
  totalUpvotes: number
  totalDownvotes: number
  averageScore: number
  lastActivityAt: Date
  karmaGained: number
}
