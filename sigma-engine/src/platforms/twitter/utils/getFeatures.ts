export default function getFeatures(type: "post" | "reply" | "like" | "retweet" | "quote") {
  // Most features are the same across actions
  const baseFeatures = {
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
  }

  switch (type) {
    case "post":
    case "reply":
      return {
        ...baseFeatures,
        rweb_video_timestamps_enabled: false,
        c9s_tweet_anatomy_moderator_badge_enabled: false,
        responsive_web_twitter_article_tweet_consumption_enabled: false,
      }
    case "quote":
      return {
        ...baseFeatures,
        rweb_video_timestamps_enabled: true,
        c9s_tweet_anatomy_moderator_badge_enabled: true,
        responsive_web_twitter_article_tweet_consumption_enabled: false,
      }
    case "like":
    case "retweet":
      // Like and retweet actions typically don't need feature flags
      return {}
    default:
      return baseFeatures
  }
}
