import { z } from "zod"

export const tokenResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string().optional(),
  expires_in: z.number(),
  token_type: z.literal("bearer"),
  scope: z.string(),
})

export type TokenResponse = z.infer<typeof tokenResponseSchema>

export interface TwitterCredentialsOAuth {
  client: "twitter"
  username: string
  email: string
  profileImageUrl?: string
  oauthData: {
    clientId: string
    userId: string
    accessToken: string
    refreshToken?: string
    expiresAt: Date
    scope: string
  }
}

export const REQUIRED_SCOPES = [
  "tweet.read", // Read tweets and user profiles
  "tweet.write", // Create and delete tweets
  "users.read", // Access user information
  "follows.read", // Read following/followers
  "follows.write", // Follow/unfollow users
  "like.read", // Read likes
  "like.write", // Like/unlike tweets
  "media.write", // Upload media files
  "offline.access", // Refresh token support
].join(" ")

export const userInfoSchema = z.object({
  data: z.object({
    id: z.string(),
    username: z.string(),
    name: z.string(),
    email: z.string().optional(),
    profile_image_url: z.string().optional().nullable(),
  }),
})

export type UserInfo = z.infer<typeof userInfoSchema>

// Twitter API Response Schemas
export const tweetDataSchema = z.object({
  id: z.string(),
  text: z.string(),
  created_at: z.string().optional(),
  author_id: z.string().optional(),
  lang: z.string().optional(),
  public_metrics: z
    .object({
      retweet_count: z.number(),
      like_count: z.number(),
      reply_count: z.number(),
      quote_count: z.number(),
    })
    .optional(),
})

export const createTweetResponseSchema = z.object({
  data: tweetDataSchema,
})

export const timelineResponseSchema = z.object({
  data: z.array(tweetDataSchema).optional(),
  includes: z
    .object({
      users: z
        .array(
          z.object({
            id: z.string(),
            username: z.string(),
            name: z.string(),
            profile_image_url: z.string().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
  meta: z
    .object({
      oldest_id: z.string().optional(),
      newest_id: z.string().optional(),
      result_count: z.number().optional(),
      next_token: z.string().optional(),
    })
    .optional(),
  errors: z
    .array(
      z.object({
        code: z.number(),
        message: z.string(),
      }),
    )
    .optional(),
  rateLimit: z
    .object({
      remaining: z.number(),
      limit: z.number(),
      reset: z.number(),
    })
    .optional(),
})

export const likeResponseSchema = z.object({
  data: z.object({
    liked: z.boolean(),
  }),
})

export const followResponseSchema = z.object({
  data: z.object({
    following: z.boolean(),
    pending_follow: z.boolean().optional(),
  }),
})

export const unfollowResponseSchema = z.object({
  data: z.object({
    following: z.boolean(),
  }),
})

// v2 media upload response schema
export const mediaUploadResponseSchemaV2 = z.object({
  data: z.object({
    id: z.string(),
    media_key: z.string(),
    size: z.number().optional(),
    expires_after_secs: z.number().optional(),
    image: z
      .object({
        image_type: z.string(),
        w: z.number(),
        h: z.number(),
      })
      .optional(),
  }),
})

// Export the v2 schema as the default
export const mediaUploadResponseSchema = mediaUploadResponseSchemaV2

export type TweetData = z.infer<typeof tweetDataSchema>
export type CreateTweetResponse = z.infer<typeof createTweetResponseSchema>
export type TimelineResponse = z.infer<typeof timelineResponseSchema>
export type LikeResponse = z.infer<typeof likeResponseSchema>
export type FollowResponse = z.infer<typeof followResponseSchema>
export type UnfollowResponse = z.infer<typeof unfollowResponseSchema>
export type MediaUploadResponse = z.infer<typeof mediaUploadResponseSchema>
