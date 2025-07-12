import { Tweet } from "@squib/db"

export interface TimelineResponse {
  tweets: Tweet[]
  next?: string
}

export interface TimelineInstruction {
  type: string
  entries?: {
    entryId: string
    sortIndex: string
    content: {
      entryType: string
      itemContent?: {
        itemType: string
        tweet_results?: {
          result?: {
            rest_id: string
            core: {
              user_results: {
                result: {
                  id: string
                  legacy: {
                    followers_count?: number
                    media_count?: number
                    name: string
                    profile_image_url_https?: string
                    screen_name?: string
                    statuses_count?: number
                    verified?: boolean
                  }
                }
              }
            }
            views?: {
              count?: number
            }
            legacy?: {
              bookmark_count: number
              created_at: string
              favorite_count: number
              full_text: string
              quote_count: number
              reply_count: number
              retweet_count: number
              user_id_str: string
              id_str: string
              entities: {
                hashtags: {}[]
                media: {
                  type?: string
                  media_url_https?: string
                }[]
                symbols: {}[]
                timestamps: {}[]
                urls: {}[]
                user_mentions: {}[]
              }
            }
          }
        }
      }
      cursorType?: string
      value?: string
    }
  }[]
}

export interface HomeTimelineApiResponse {
  data?: {
    home: {
      home_timeline_urt: {
        instructions: TimelineInstruction[]
      }
    }
  }
}

export interface FollowingTimelineApiResponse {
  data?: {
    home: {
      home_timeline_urt: {
        instructions: TimelineInstruction[]
      }
    }
  }
}
