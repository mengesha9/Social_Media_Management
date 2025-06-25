import callLLMWithRetry from "../../../utils/callLLMWithRetry"
import { CharacterFileData } from "../createInitialCharacterFile"

export default async function generatePostExamples(data: CharacterFileData) {
  // For post examples, we primarily use their actual tweets
  if (!data.tweets || data.tweets.length === 0) {
    console.log("[Generate Post Examples] No tweet data available")
    return []
  }

  // Collect all selected tweets from all accounts
  const allTweets = data.tweets.flatMap((tweet) => tweet.selectedTweets)

  if (allTweets.length === 0) {
    console.log("[Generate Post Examples] No selected tweets available")
    return []
  }

  const postLengthMin = data.user.onboarding.typicalPostLength[0] * 4 // Convert to character count
  const postLengthMax = data.user.onboarding.typicalPostLength[1] * 4

  const filteredAllTweetsByLength = allTweets.filter((tweet) => {
    const length = tweet.length
    return length >= postLengthMin - 15 && length <= 280
  })

  // If we have enough high-quality tweets, use them directly
  if (filteredAllTweetsByLength.length >= 8) {
    // Take the first 8-12 tweets as examples
    return filteredAllTweetsByLength.slice(
      0,
      Math.min(12, filteredAllTweetsByLength.length)
    )
  }

  // If we don't have enough tweets, use LLM to generate additional examples
  // based on the existing tweets and onboarding data
  const promptData = {
    name: data.user.onboarding.name,
    existingTweets: allTweets,
    personalOrBrand: data.user.onboarding.personalOrBrand,
    overallGoals: data.user.onboarding.overallGoals,
    audienceTarget: data.user.onboarding.audienceTarget,
    typicalPostLength: data.user.onboarding.typicalPostLength,
  }

  const prompt = `Based on the following real posts from ${promptData.name}, generate additional post examples that match their style and voice. These will be used as examples for an AI persona.

Existing posts from ${promptData.name}:
${promptData.existingTweets.map((tweet, index) => `${index + 1}. ${tweet}`).join("\n")}

Context:
- This is for a ${promptData.personalOrBrand} brand
- Goals: ${promptData.overallGoals.join(", ")}
- Target audience: ${promptData.audienceTarget || "Not specified"}
- Each post length MUST be between ${postLengthMin} to ${postLengthMax} characters

Generate ${8 - allTweets.length} additional post examples that:
1. Match the writing style and tone of the existing posts
2. Cover similar topics and themes
3. Feel authentic to this person's voice
4. Are between ${postLengthMin} to ${postLengthMax} characters
5. Align with their goals and target audience

Return the posts exactly as they would appear on social media, including any hashtags, mentions, or formatting the person typically uses.

IMPORTANT: Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["post 1", "post 2", "post 3"]`

  const response = await callLLMWithRetry<string[]>(
    prompt,
    3000,
    false,
    `
    Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["post 1", "post 2", "post 3"]. Posts must be between ${postLengthMin} to ${postLengthMax} characters.
  `
  )
  if (!response) {
    console.log("[Generate Post Examples] Failed to generate post examples")
    return []
  }

  // make sure that posts are within the length range +- 20 characters (up to 280 characters)
  const validPosts = response.filter((post) => {
    const length = post.length
    return (
      length >= postLengthMin - 15 &&
      length <= Math.min(postLengthMax + 15, 280)
    )
  })

  return validPosts
}
