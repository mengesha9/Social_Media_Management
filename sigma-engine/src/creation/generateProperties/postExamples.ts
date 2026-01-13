import callLLM from "@squib/llm"
import z from "zod"
import { LinkedInPost } from "../../platforms/linkedin/types"
import { CharacterFileData, GenerationError } from "../client"

const postExamplesResponseSchema = z.array(z.string())

// Helper function to detect LinkedIn focus
function isLinkedInFocused(data: CharacterFileData): boolean {
  return !!(
    data.onboarding.linkedinUrl ||
    data.linkedinProfile ||
    data.linkedinTimeline ||
    (!data.onboarding.mainTwitterAccount && !data.onboarding.otherTwitterAccounts?.length)
  )
}

export default async function generatePostExamples(data: CharacterFileData) {
  const promptData = {
    name: data.onboarding.name,
    personalOrBrand: data.onboarding.personalOrBrand,
    existingTwitterPosts: null as string[] | null,
    existingLinkedInPosts: null as string[] | null,
    typicalPostLength: data.onboarding.typicalPostLength,
    communicationStyle: data.onboarding.additionalVoiceInfo,
  }

  // Collect Twitter posts
  if (data.twitterData && data.twitterData.length > 0) {
    promptData.existingTwitterPosts = data.twitterData
      .flatMap((result) => result.tweets.map((tweet) => tweet.fullText))
      .filter((text) => text.length > 30) // Filter out very short tweets
      .sort(() => Math.random() - 0.5)
      .slice(0, 30)
  }

  // Collect LinkedIn posts
  if (data.linkedinTimeline && data.linkedinTimeline.length > 0) {
    promptData.existingLinkedInPosts = data.linkedinTimeline
      .filter((post: LinkedInPost) => post.post_text && post.post_text.trim().length > 30)
      .slice(0, 20)
      .map((post: LinkedInPost) => post.post_text || "")
  }

  const isLinkedIn = isLinkedInFocused(data)
  const platform = isLinkedIn ? "LinkedIn" : "Twitter"

  // Use user's preferred post length for both platforms
  // Note: typicalPostLength is stored in WORDS, convert to CHARACTERS (1 word ≈ 5 chars)
  const minLength = Math.min(promptData.typicalPostLength[0] * 5, 3000)
  const maxLength = Math.min(promptData.typicalPostLength[1] * 5, 3000)
  const characterCount = `${minLength}-${maxLength} characters`

  const prompt = `Generate example ${platform} posts for ${promptData.name}'s AI persona. These should capture their voice, style, and typical content.

Platform context: ${platform}
${isLinkedIn ? "IMPORTANT: This is for LinkedIn. Posts should be professional, thoughtful, and NOT use hashtags or emojis." : "This is for Twitter. Posts can be more casual and use appropriate social media conventions."}

Post length preference: ${characterCount}
${promptData.communicationStyle ? `Communication style notes: ${promptData.communicationStyle}` : ""}

${
  promptData.existingTwitterPosts && promptData.existingTwitterPosts.length > 0
    ? `Example Twitter posts from ${promptData.name}:
${promptData.existingTwitterPosts.join("\n\n")}`
    : ""
}

${
  promptData.existingLinkedInPosts && promptData.existingLinkedInPosts.length > 0
    ? `Example LinkedIn posts from ${promptData.name}:
${promptData.existingLinkedInPosts.join("\n\n")}`
    : ""
}

Generate 10-15 example posts that:
- Match the style and tone of the existing posts (if provided)
- Cover a variety of their typical topics
- Feel authentic to their voice
- Are appropriate for ${platform}
- Vary in style (insights, questions, observations, announcements, etc.)
${isLinkedIn ? "- Do NOT include hashtags or emojis" : ""}

Each post should be complete and ready to publish.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  const response = await callLLM<string[]>(prompt, {
    apiKey: process.env.CEREBRAS_API_KEY!,
    provider: "cerebras",
    maxTokens: 4000,
    zodSchema: postExamplesResponseSchema,
  })

  if (!response || response.length === 0) {
    throw new GenerationError("post examples")
  }

  // If LinkedIn, ensure no hashtags or emojis
  if (isLinkedIn) {
    return response.map((post) =>
      post
        .replace(/#\w+/g, "")
        .replace(
          /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu,
          "",
        )
        .trim(),
    )
  }

  return response
}
