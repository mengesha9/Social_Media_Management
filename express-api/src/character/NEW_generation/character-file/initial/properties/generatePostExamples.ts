import z from "zod"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { CharacterFileData, GenerationError } from "../createInitialCharacterFile"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

const postExamplesResponseSchema = z.array(z.string())

export default async function generatePostExamples(data: CharacterFileData) {
  // For post examples, we primarily use their actual tweets
  if (!data.tweets || data.tweets.length === 0) {
    // If no tweets but we have file examples, use those
    if (data.files.postExamples.length > 0) {
      const allFileExamples = data.files.postExamples.flatMap((file) => file.examples)
      return allFileExamples.slice(0, 12) // Limit to 12 examples
    }
    logger.warn(
      "[Generate Post Examples] No tweet data or file examples available - generating fallback examples",
    )
    return await generateFallbackPostExamples(data)
  }

  // Collect all selected tweets from all accounts
  const allTweets = data.tweets.flatMap((tweet) => tweet.selectedTweets)

  if (allTweets.length === 0) {
    // If no tweets but we have file examples, use those
    if (data.files.postExamples.length > 0) {
      const allFileExamples = data.files.postExamples.flatMap((file) => file.examples)
      return allFileExamples.slice(0, 12) // Limit to 12 examples
    }
    logger.warn(
      "[Generate Post Examples] No selected tweets or file examples available - generating fallback examples",
    )
    return await generateFallbackPostExamples(data)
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
    }),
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

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  const response = await callLLM<string[]>(prompt, {
    apiKey: ANTHROPIC_CHAR_KEY,
    maxTokens: 3000,
    zodSchema: postExamplesResponseSchema,
  })
  if (!response || response.length === 0) {
    throw new GenerationError("[Generate Post Examples] Failed to generate post examples")
  }

  // make sure that posts are within the length range +- 20 characters (up to 280 characters)
  const validPosts = response.filter((post) => {
    const length = post.length
    return length >= postLengthMin - 15 && length <= Math.min(postLengthMax + 15, 280)
  })

  // Combine existing examples with generated ones
  return [...allExamples, ...validPosts].slice(0, 12)
}

async function generateFallbackPostExamples(data: CharacterFileData): Promise<string[]> {
  const postLengthMin = data.user.onboarding.typicalPostLength[0] * 4 // Convert to character count
  const postLengthMax = data.user.onboarding.typicalPostLength[1] * 4

  const promptData = {
    name: data.user.onboarding.name,
    personalOrBrand: data.user.onboarding.personalOrBrand,
    overallGoals: data.user.onboarding.overallGoals,
    audienceTarget: data.user.onboarding.audienceTarget,
    typicalPostLength: data.user.onboarding.typicalPostLength,
  }

  const prompt = `Generate social media post examples for ${promptData.name}. Since no existing content is available, create posts that would be appropriate for this persona.

Context:
- This is for a ${promptData.personalOrBrand} brand
- Goals: ${promptData.overallGoals.join(", ")}
- Target audience: ${promptData.audienceTarget || "General audience"}
- Each post length MUST be between ${postLengthMin} to ${postLengthMax} characters

Generate 8 post examples that:
1. Are appropriate for their goals and brand type
2. Match their target audience
3. Are between ${postLengthMin} to ${postLengthMax} characters
4. Cover diverse topics relevant to their goals
5. Feel authentic and engaging
6. Include variety in tone and style

Return the posts exactly as they would appear on social media, including any hashtags or formatting that would be appropriate for this type of account.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  try {
    const response = await callLLM<string[]>(prompt, {
      apiKey: ANTHROPIC_CHAR_KEY,
      maxTokens: 2000,
      zodSchema: postExamplesResponseSchema,
    })

    if (!response || response.length === 0) {
      logger.error("[Generate Fallback Post Examples] Failed to generate fallback post examples")
      return getDefaultPostExamples(data)
    }

    // Filter posts by length
    const validPosts = response.filter((post) => {
      const length = post.length
      return length >= postLengthMin - 15 && length <= Math.min(postLengthMax + 15, 280)
    })

    if (validPosts.length === 0) {
      logger.warn("[Generate Fallback Post Examples] No valid posts generated, using defaults")
      return getDefaultPostExamples(data)
    }

    return validPosts.slice(0, 8)
  } catch (error) {
    logger.error("[Generate Fallback Post Examples] Error generating fallback examples:", error)
    return getDefaultPostExamples(data)
  }
}

function getDefaultPostExamples(data: CharacterFileData): string[] {
  const goals = data.user.onboarding.overallGoals.join(", ")
  const brand = data.user.onboarding.personalOrBrand
  const name = data.user.onboarding.name

  // Return some basic default examples based on their goals and brand type
  const baseExamples = [
    `Excited to share my latest insights on ${goals}. What trends are you seeing in your field?`,
    `Just finished working on something amazing. The power of ${goals} never ceases to inspire me.`,
    `Monday motivation: Remember that every expert was once a beginner. Keep pushing forward! 💪`,
    `Grateful for the opportunity to connect with so many like-minded people. This community is incredible.`,
    `Quick tip: Focus on progress, not perfection. Small steps lead to big results.`,
    `Reflecting on this week's learnings. Growth happens when we step outside our comfort zone.`,
    `Anyone else find that the best ideas come when you least expect them? 💡`,
    `Building something meaningful takes time, but the journey is just as important as the destination.`,
  ]

  // Adjust examples based on brand type
  if (brand === "brand") {
    return [
      `Our latest initiative focusing on ${goals} is showing promising results. Innovation drives progress.`,
      `Team collaboration leads to breakthrough moments. Proud of what we've accomplished together.`,
      `Industry insights: The landscape is evolving rapidly. Staying adaptable is key to success.`,
      `Client success stories remind us why we do what we do. Impact matters more than metrics.`,
      `Looking ahead to Q4 goals. Strategic planning and execution will be our focus areas.`,
      `Investing in our team's growth continues to be our top priority. People-first approach works.`,
      `Market trends suggest exciting opportunities ahead. Ready to embrace the challenges.`,
      `Partnerships and collaboration unlock new possibilities. Excited about upcoming announcements.`,
    ]
  }

  return baseExamples
}
