import z from "zod"
import callLLMWithRetry from "../../../utils/callLLMWithRetry"
import { CharacterFileData, GenerationError } from "../createInitialCharacterFile"

const postExamplesResponseSchema = z.array(z.string())

export default async function generatePostExamples(data: CharacterFileData) {
  // For post examples, we primarily use their actual tweets
  if (!data.tweets || data.tweets.length === 0) {
    // If no tweets but we have file examples, use those
    if (data.files.postExamples.length > 0) {
      const allFileExamples = data.files.postExamples.flatMap(
        (file) => file.examples
      )
      return allFileExamples.slice(0, 12) // Limit to 12 examples
    }
    console.log(
      "[Generate Post Examples] No tweet data or file examples available"
    )
    return []
  }

  // Collect all selected tweets from all accounts
  const allTweets = data.tweets.flatMap((tweet) => tweet.selectedTweets)

  if (allTweets.length === 0) {
    // If no tweets but we have file examples, use those
    if (data.files.postExamples.length > 0) {
      const allFileExamples = data.files.postExamples.flatMap(
        (file) => file.examples
      )
      return allFileExamples.slice(0, 12) // Limit to 12 examples
    }
    console.log(
      "[Generate Post Examples] No selected tweets or file examples available"
    )
    return []
  }

  const postLengthMin = data.user.onboarding.typicalPostLength[0] * 4 // Convert to character count
  const postLengthMax = data.user.onboarding.typicalPostLength[1] * 4

  const filteredAllTweetsByLength = allTweets.filter((tweet) => {
    const length = tweet.length
    return length >= postLengthMin - 15 && length <= 280
  })

  // Add file examples to the pool if available
  const fileExamples = data.files.postExamples.flatMap((file) =>
    file.examples.filter((example) => {
      const length = example.length
      return length >= postLengthMin - 15 && length <= 280
    })
  )

  const allExamples = [...filteredAllTweetsByLength, ...fileExamples]

  // If we have enough high-quality examples, use them directly
  if (allExamples.length >= 8) {
    // Take the first 8-12 examples
    return allExamples.slice(0, Math.min(12, allExamples.length))
  }

  // If we don't have enough examples, use LLM to generate additional examples
  // based on the existing content and onboarding data
  const promptData = {
    name: data.user.onboarding.name,
    existingTweets: allTweets,
    fileExamples: data.files.postExamples,
    personalOrBrand: data.user.onboarding.personalOrBrand,
    overallGoals: data.user.onboarding.overallGoals,
    audienceTarget: data.user.onboarding.audienceTarget,
    typicalPostLength: data.user.onboarding.typicalPostLength,
  }

  const prompt = `Based on the following content from ${promptData.name}, generate additional post examples that match their style and voice. These will be used as examples for an AI persona.

${
  promptData.existingTweets.length > 0
    ? `Existing posts from ${promptData.name}:
${promptData.existingTweets.map((tweet, index) => `${index + 1}. ${tweet}`).join("\n")}`
    : ""
}

${
  promptData.fileExamples.length > 0
    ? `Additional content examples from their files:
    
${promptData.fileExamples.map((file, index) => {
  return `
    File ${index + 1} Summary: ${file.summary}
    File ${index + 1} Examples: ${file.examples.join(" | ")}
  `
})}`
    : ""
}

Context:
- This is for a ${promptData.personalOrBrand} brand
- Goals: ${promptData.overallGoals.join(", ")}
- Target audience: ${promptData.audienceTarget || "Not specified"}
- Each post length MUST be between ${postLengthMin} to ${postLengthMax} characters

Generate ${Math.max(8 - allExamples.length, 3)} additional post examples that:
1. Match the writing style and tone of the existing content
2. Cover similar topics and themes
3. Feel authentic to this person's voice
4. Are between ${postLengthMin} to ${postLengthMax} characters
5. Align with their goals and target audience

Return the posts exactly as they would appear on social media, including any hashtags, mentions, or formatting the person typically uses.

IMPORTANT: Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["post 1", "post 2", "post 3"]`

  const response = await callLLMWithRetry<string[]>(prompt, {
    maxTokens: 3000,
    zodSchema: postExamplesResponseSchema,
  })
  if (!response || response.length === 0) {
    throw new GenerationError("[Generate Post Examples] Failed to generate post examples")
  }

  // make sure that posts are within the length range +- 20 characters (up to 280 characters)
  const validPosts = response.filter((post) => {
    const length = post.length
    return (
      length >= postLengthMin - 15 &&
      length <= Math.min(postLengthMax + 15, 280)
    )
  })

  // Combine existing examples with generated ones
  return [...allExamples, ...validPosts].slice(0, 12)
}
