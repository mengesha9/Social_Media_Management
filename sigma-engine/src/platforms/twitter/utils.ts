import logger from "@squib/logger"
import { TwitterClient } from "./client"
import { Tweet } from "@squib/db"
import { FollowingTimelineApiResponse, HomeTimelineApiResponse } from "./fetch-types"
import fs from "fs"

export function formatTweetForPrompt(tweet: Tweet) {
  if (!tweet.text) {
    return null
  }
  let returnedCopy = `${tweet.text}`
  // remove links from tweet
  const links = returnedCopy.match(/https?:\/\/[^\s]+/g)
  if (links) {
    returnedCopy = returnedCopy.replace(links.join(" "), "")
  }

  if (returnedCopy.trim().length <= 5) {
    return null
  }

  return returnedCopy
}

export async function sendLikeToTwitter(tweetId: string, client: TwitterClient) {
  const authenticatedFetch = await client.getAuthenticatedFetch()
  const url = "https://twitter.com/i/api/graphql/lI07N6Otwv1PhnEgXILM7A/FavoriteTweet"

  const response = await authenticatedFetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      variables: {
        tweet_id: tweetId,
      },
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Like action failed: ${response.status} - ${errorText}`)
  }

  const responseJson = (await response.json()) as { errors: { message: string }[] }
  if (responseJson.errors && responseJson.errors.length > 0) {
    throw new Error(
      `Like action failed with errors: ${responseJson.errors.map((e: any) => e.message).join(", ")}`,
    )
  }

  logger.info(`Liked tweet ${tweetId}`)
}

export async function sendReplyToTwitter(tweetId: string, content: string, client: TwitterClient) {
  const url = "https://twitter.com/i/api/graphql/a1p9RWpkYKBjWv_I3WzS-A/CreateTweet"
  const authenticatedFetch = await client.getAuthenticatedFetch()

  const variables = {
    tweet_text: content,
    dark_request: false,
    media: {
      media_entities: [],
      possibly_sensitive: false,
    },
    semantic_annotation_ids: [],
    reply: {
      in_reply_to_tweet_id: tweetId,
    },
  }

  // Updated features object to match Eliza's exact configuration
  const features = {
    interactive_text_enabled: true,
    longform_notetweets_inline_media_enabled: false,
    responsive_web_text_conversations_enabled: false,
    tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: false,
    vibe_api_enabled: false,
    rweb_lists_timeline_redesign_enabled: true,
    responsive_web_graphql_exclude_directive_enabled: true,
    verified_phone_label_enabled: false,
    creator_subscriptions_tweet_preview_api_enabled: true,
    responsive_web_graphql_timeline_navigation_enabled: true,
    responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
    tweetypie_unmention_optimization_enabled: true,
    responsive_web_edit_tweet_api_enabled: true,
    graphql_is_translatable_rweb_tweet_is_translatable_enabled: true,
    view_counts_everywhere_api_enabled: true,
    longform_notetweets_consumption_enabled: true,
    tweet_awards_web_tipping_enabled: false,
    freedom_of_speech_not_reach_fetch_enabled: true,
    standardized_nudges_misinfo: true,
    longform_notetweets_rich_text_read_enabled: true,
    responsive_web_enhance_cards_enabled: false,
    subscriptions_verification_info_enabled: true,
    subscriptions_verification_info_reason_enabled: true,
    subscriptions_verification_info_verified_since_enabled: true,
    super_follow_badge_privacy_enabled: false,
    super_follow_exclusive_tweet_notifications_enabled: false,
    super_follow_tweet_api_enabled: false,
    super_follow_user_api_enabled: false,
    android_graphql_skip_api_media_color_palette: false,
    creator_subscriptions_subscription_count_enabled: false,
    blue_business_profile_image_shape_enabled: false,
    unified_cards_ad_metadata_container_dynamic_card_content_query_enabled: false,
    rweb_video_timestamps_enabled: false,
    c9s_tweet_anatomy_moderator_badge_enabled: false,
    responsive_web_twitter_article_tweet_consumption_enabled: false,
  }

  const response = await authenticatedFetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      variables,
      features,
      fieldToggles: {},
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Reply action failed: ${response.status} - ${errorText}`)
  }

  const responseData = (await response.json()) as
    | { errors: { message: string; code: number }[]; data: null }
    | { errors: null; data: { create_tweet: { tweet_results: { result: { rest_id: string } } } } }

  if (responseData.errors && responseData.errors.length > 0) {
    for (const error of responseData.errors) {
      logger.error(`Reply action failed with error (${error.code}) - ${error.message}`)
    }
    throw new Error(
      `Reply action failed with errors: ${responseData.errors.map((e: any) => e.message).join(", ")}`,
    )
  }

  logger.info(`Replied to tweet ${tweetId}`)
  return responseData
}

export async function sendRepostToTwitter(tweetId: string, client: TwitterClient) {
  const authenticatedFetch = await client.getAuthenticatedFetch()
  const url = "https://twitter.com/i/api/graphql/ojPdsZsimiJrUGLR1sjUtA/CreateRetweet"

  const response = await authenticatedFetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      variables: {
        tweet_id: tweetId,
        dark_request: false,
      },
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Repost action failed: ${response.status} - ${errorText}`)
  }

  const responseJson = (await response.json()) as any
  if (responseJson.errors && responseJson.errors.length > 0) {
    throw new Error(
      `Repost action failed with errors: ${responseJson.errors.map((e: any) => e.message).join(", ")}`,
    )
  }

  if (!responseJson.data?.create_retweet?.retweet_results?.result?.rest_id) {
    throw new Error(`Repost action failed: ${tweetId}`)
  }

  logger.info(`Retweeted tweet ${tweetId}`)
}

export async function sendQuoteToTwitter(tweetId: string, content: string, client: TwitterClient) {
  const authenticatedFetch = await client.getAuthenticatedFetch()
  const url = "https://twitter.com/i/api/graphql/a1p9RWpkYKBjWv_I3WzS-A/CreateTweet"

  const variables = {
    tweet_text: content,
    dark_request: false,
    attachment_url: `https://twitter.com/twitter/status/${tweetId}`,
    media: {
      media_entities: [],
      possibly_sensitive: false,
    },
    semantic_annotation_ids: [],
  }

  // Updated features object to match Eliza's exact configuration for quotes
  const features = {
    interactive_text_enabled: true,
    longform_notetweets_inline_media_enabled: false,
    responsive_web_text_conversations_enabled: false,
    tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: false,
    vibe_api_enabled: false,
    rweb_lists_timeline_redesign_enabled: true,
    responsive_web_graphql_exclude_directive_enabled: true,
    verified_phone_label_enabled: false,
    creator_subscriptions_tweet_preview_api_enabled: true,
    responsive_web_graphql_timeline_navigation_enabled: true,
    responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
    tweetypie_unmention_optimization_enabled: true,
    responsive_web_edit_tweet_api_enabled: true,
    graphql_is_translatable_rweb_tweet_is_translatable_enabled: true,
    view_counts_everywhere_api_enabled: true,
    longform_notetweets_consumption_enabled: true,
    tweet_awards_web_tipping_enabled: false,
    freedom_of_speech_not_reach_fetch_enabled: true,
    standardized_nudges_misinfo: true,
    longform_notetweets_rich_text_read_enabled: true,
    responsive_web_enhance_cards_enabled: false,
    subscriptions_verification_info_enabled: true,
    subscriptions_verification_info_reason_enabled: true,
    subscriptions_verification_info_verified_since_enabled: true,
    super_follow_badge_privacy_enabled: false,
    super_follow_exclusive_tweet_notifications_enabled: false,
    super_follow_tweet_api_enabled: false,
    super_follow_user_api_enabled: false,
    android_graphql_skip_api_media_color_palette: false,
    creator_subscriptions_subscription_count_enabled: false,
    blue_business_profile_image_shape_enabled: false,
    unified_cards_ad_metadata_container_dynamic_card_content_query_enabled: false,
    rweb_video_timestamps_enabled: true,
    c9s_tweet_anatomy_moderator_badge_enabled: true,
    responsive_web_twitter_article_tweet_consumption_enabled: false,
  }

  const response = await authenticatedFetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      variables,
      features,
      fieldToggles: {},
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Quote action failed: ${response.status} - ${errorText}`)
  }

  const responseData = (await response.json()) as
    | { errors: { message: string; code: number }[]; data: null }
    | { errors: null; data: { create_tweet: { tweet_results: { result: { rest_id: string } } } } }

  if (responseData.errors && responseData.errors.length > 0) {
    for (const error of responseData.errors) {
      logger.error(`Quote action failed with error (${error.code}) - ${error.message}`)
    }
    throw new Error(
      `Quote action failed with errors: ${responseData.errors.map((e: any) => e.message).join(", ")}`,
    )
  }

  logger.info(`Quoted tweet ${tweetId}`)
  return responseData
}

export async function getTimelineFromTwitter(
  count: number,
  client: TwitterClient,
  timeline: "following" | "home",
  cursor?: string | null,
) {
  const variables = {
    count,
    includePromotedContent: true,
    latestControlAvailable: true,
    requestContext: "launch",
    ...(timeline === "following" && {
      withCommunity: true,
    }),
    ...(cursor && { cursor }),
  }

  // Updated features object to match Eliza's exact configuration
  const features = {
    ...(timeline === "following" && {
      profile_label_improvements_pcf_label_in_post_enabled: true,
    }),
    rweb_tipjar_consumption_enabled: true,
    responsive_web_graphql_exclude_directive_enabled: true,
    verified_phone_label_enabled: false,
    creator_subscriptions_tweet_preview_api_enabled: true,
    responsive_web_graphql_timeline_navigation_enabled: true,
    responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
    communities_web_enable_tweet_community_results_fetch: true,
    c9s_tweet_anatomy_moderator_badge_enabled: true,
    articles_preview_enabled: true,
    responsive_web_edit_tweet_api_enabled: true,
    graphql_is_translatable_rweb_tweet_is_translatable_enabled: true,
    view_counts_everywhere_api_enabled: true,
    longform_notetweets_consumption_enabled: true,
    responsive_web_twitter_article_tweet_consumption_enabled: true,
    tweet_awards_web_tipping_enabled: false,
    creator_subscriptions_quote_tweet_preview_enabled: false,
    freedom_of_speech_not_reach_fetch_enabled: true,
    standardized_nudges_misinfo: true,
    tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: true,
    rweb_video_timestamps_enabled: true,
    longform_notetweets_rich_text_read_enabled: true,
    longform_notetweets_inline_media_enabled: true,
    responsive_web_enhance_cards_enabled: false,
  }

  const authenticatedFetch = await client.getAuthenticatedFetch()

  let url: string
  if (timeline === "following") {
    url = `https://x.com/i/api/graphql/K0X1xbCZUjttdK8RazKAlw/HomeLatestTimeline?variables=${encodeURIComponent(
      JSON.stringify(variables),
    )}&features=${encodeURIComponent(JSON.stringify(features))}`
  } else if (timeline === "home") {
    url = `https://x.com/i/api/graphql/HJFjzBgCs16TqxewQOeLNg/HomeTimeline?variables=${encodeURIComponent(
      JSON.stringify(variables),
    )}&features=${encodeURIComponent(JSON.stringify(features))}`
  } else {
    throw new Error("Invalid timeline type")
  }

  const response = await authenticatedFetch(url, {
    method: "GET",
    headers: {
      "content-type": "application/json",
    },
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`${timeline} timeline API error: ${response.status} - ${errorText}`)
  }

  const data = (await response.json()) as { errors: { message: string; code: string }[] }
  if (data.errors && data.errors.length > 0) {
    for (const error of data.errors) {
      logger.error(`Timeline fetch error (${error.code}) - ${error.message}`)
    }
    throw new Error(
      `Timeline fetch failed with errors: ${data.errors.map((e: any) => e.message).join(", ")}`,
    )
  }

  if (timeline === "following") {
    return data as FollowingTimelineApiResponse
  } else if (timeline === "home") {
    return data as HomeTimelineApiResponse
  } else {
    throw new Error("Invalid timeline type")
  }
}
