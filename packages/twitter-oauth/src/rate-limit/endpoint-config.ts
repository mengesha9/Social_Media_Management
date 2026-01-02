export enum TwitterEndpoint {
  CREATE_TWEET = "create_tweet",
  LIKE_TWEET = "like_tweet",
  UNLIKE_TWEET = "unlike_tweet",
  RETWEET = "retweet",
  UNRETWEET = "unretweet",
  FOLLOW_USER = "follow_user",
  UNFOLLOW_USER = "unfollow_user",
  SEND_DM = "send_dm",
  GET_HOME_TIMELINE = "get_home_timeline",
  GET_USER_TWEETS = "get_user_tweets",
  GET_FOLLOWERS = "get_followers",
  SEARCH_TWEETS = "search_tweets",
}

export interface EndpointRateLimit {
  limit: number
  windowMs: number
  dailyLimit?: number
}

// https://docs.x.com/x-api/fundamentals/rate-limits  - BASIC PLAN LIMITS
export const TWITTER_RATE_LIMITS: Record<TwitterEndpoint, EndpointRateLimit> = {
  [TwitterEndpoint.CREATE_TWEET]: {
    limit: 100,
    windowMs: 24 * 60 * 60 * 1000, // 24 hours
  },
  [TwitterEndpoint.LIKE_TWEET]: {
    limit: 200,
    windowMs: 24 * 60 * 60 * 1000, // 24 hours
  },
  [TwitterEndpoint.UNLIKE_TWEET]: {
    limit: 100,
    windowMs: 24 * 60 * 60 * 1000, // 24 hours
  },
  [TwitterEndpoint.RETWEET]: {
    limit: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
  [TwitterEndpoint.UNRETWEET]: {
    limit: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
  [TwitterEndpoint.FOLLOW_USER]: {
    limit: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
  [TwitterEndpoint.UNFOLLOW_USER]: {
    limit: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
  [TwitterEndpoint.SEND_DM]: {
    limit: 1,
    windowMs: 24 * 60 * 60 * 1000, // 24 hours
  },
  [TwitterEndpoint.GET_HOME_TIMELINE]: {
    limit: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
  [TwitterEndpoint.GET_USER_TWEETS]: {
    limit: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
  [TwitterEndpoint.GET_FOLLOWERS]: {
    limit: 100,
    windowMs: 24 * 60 * 60 * 1000, // 24 hours
  },
  [TwitterEndpoint.SEARCH_TWEETS]: {
    limit: 60,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
}
