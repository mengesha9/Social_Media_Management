export interface RedditTokens {
  accessToken: string
  refreshToken: string
  expiresAt: Date
  scope: string
  tokenType: string
}

export interface RedditUserInfo {
  id: string
  name: string
  iconImg: string
  linkKarma: number
  commentKarma: number
  totalKarma: number
  created: number
  isGold: boolean
  isMod: boolean
  hasVerifiedEmail: boolean
  subreddit?: {
    displayName: string
    publicDescription: string
    subscribers: number
  }
}

export interface RedditAPIError {
  error: string
  errorDescription?: string
  message?: string
}

export interface RedditOAuthConfig {
  clientId: string
  clientSecret: string
  redirectUri: string
  userAgent: string
}

export interface RedditPost {
  id: string
  name: string // fullname (t3_id)
  title: string
  selftext?: string
  url?: string
  subreddit: string
  subredditNamePrefixed: string
  author: string
  score: number
  numComments: number
  created: number
  createdUtc: number
  over18: boolean
  spoiler: boolean
  locked: boolean
  stickied: boolean
  permalink: string
}

export interface RedditComment {
  id: string
  name: string // fullname (t1_id)
  body: string
  author: string
  score: number
  created: number
  createdUtc: number
  subreddit: string
  parentId: string
  linkId: string
  permalink: string
}

// Media upload workflow types
export type RedditMediaAsset = {
  id: string
  state: "new" | "uploading" | "ready" | "failed"
  kind: "image" | "video"
}

export type SubmitMediaParams = {
  subreddit: string
  title: string
  mimeType: string
  bytes?: Uint8Array
  externalUrl?: string
}

export interface SubredditRule {
  kind: string
  description: string
  shortName: string
  violationReason: string
  createdUtc: number
  priority: number
}

export interface SubredditInfo {
  displayName: string
  displayNamePrefixed: string
  title: string
  publicDescription: string
  description: string
  subscribers: number
  activeUserCount: number
  created: number
  createdUtc: number
  over18: boolean
  rules: SubredditRule[]
}
