import z from "zod"
import callLLM from "@squib/llm"
import { CharacterFileData, GenerationError } from "../client"

const styleResponseSchema = z.object({
  all: z.array(z.string()),
  chat: z.array(z.string()),
  post: z.array(z.string()),
})

// Helper function to detect LinkedIn onboarding from form data
function isLinkedInOnboarding(data: CharacterFileData): boolean {
  const onboarding = data.onboarding
  return !!(
    onboarding.professionalTitle ||
    onboarding.companyOrOrganization ||
    onboarding.yearsOfExperience ||
    onboarding.thoughtLeadershipFocus ||
    onboarding.professionalObjectives ||
    onboarding.contentStrategy ||
    onboarding.communicationApproach ||
    onboarding.professionalTone ||
    onboarding.contentTypes ||
    onboarding.commentStyle ||
    onboarding.storytellingApproach ||
    onboarding.thoughtLeadershipStyle ||
    onboarding.linkedinInfluencers ||
    onboarding.peopleToEmulate ||
    onboarding.competitors ||
    // Also check for existing LinkedIn URL as a fallback
    onboarding.linkedinUrl
  )
}

export default async function generateStyle(data: CharacterFileData) {
  const promptData = {
    name: data.onboarding.name,
    tweets: null as string[] | null,
    linkedinPosts: null as string[] | null,
    personalityTraits: {
      humor: data.onboarding.humorScale,
      sarcasm: data.onboarding.sarcasmScale,
      imagination: data.onboarding.imaginationScale,
      optimism: data.onboarding.optimismScale,
      empathy: data.onboarding.empathyScale,
      humility: data.onboarding.humilityScale,
    },
    phrases: data.onboarding.phrases,
    additionalVoiceInfo: data.onboarding.additionalVoiceInfo,
    typicalPostLength: data.onboarding.typicalPostLength,
    typicalReplyLength: data.onboarding.typicalReplyLength,
  }

  // Get Twitter writing samples
  if (data.twitterData && data.twitterData.length > 0) {
    promptData.tweets = data.twitterData
      .flatMap((result) => result.tweets.map((tweet) => tweet.fullText))
      .slice(0, 20)
  }

  // Get LinkedIn writing samples
  if (data.linkedinTimeline && data.linkedinTimeline.length > 0) {
    promptData.linkedinPosts = data.linkedinTimeline
      .filter((post) => post.post_text && post.post_text.trim().length > 50)
      .slice(0, 15)
      .map((post) => post.post_text || "")
  }

  // Check if this is LinkedIn onboarding
  const isLinkedIn = isLinkedInOnboarding(data)
  const platformContext = isLinkedIn ? "LinkedIn" : "Twitter"
  const platformSpecificGuidelines = isLinkedIn
    ? "IMPORTANT: This is for LinkedIn content. Professional tone is required. Do not use hashtags or emojis in posts."
    : "This is for Twitter content. Social media conventions apply."

  const prompt = `Analyze the writing style of ${promptData.name} and generate style guidelines that capture how they communicate. These will be used to maintain consistency in their AI persona on ${platformContext}.

${platformSpecificGuidelines}

Available data:
${
  promptData.tweets && promptData.tweets.length > 0
    ? `Twitter writing samples:
${promptData.tweets.join("\n")}`
    : ""
}

${
  promptData.linkedinPosts && promptData.linkedinPosts.length > 0
    ? `LinkedIn writing samples:
${promptData.linkedinPosts.join("\n\n")}`
    : ""
}

Personality traits (scale 0-100):
- Humor: ${promptData.personalityTraits.humor}/100
- Sarcasm: ${promptData.personalityTraits.sarcasm}/100
- Imagination: ${promptData.personalityTraits.imagination}/100
- Optimism: ${promptData.personalityTraits.optimism}/100
- Empathy: ${promptData.personalityTraits.empathy}/100
- Humility: ${promptData.personalityTraits.humility}/100

${promptData.phrases && promptData.phrases.length > 0 ? `Favorite phrases: ${promptData.phrases.join(", ")}` : ""}
${promptData.additionalVoiceInfo ? `Additional voice notes: ${promptData.additionalVoiceInfo}` : ""}

Typical post length: ${promptData.typicalPostLength[0] * 4}-${promptData.typicalPostLength[1] * 4} characters
Typical reply length: ${promptData.typicalReplyLength[0] * 4}-${promptData.typicalReplyLength[1] * 4} characters

Generate style guidelines in three categories:

1. **all**: General style rules that apply to all communication
2. **chat**: Specific guidelines for conversations and replies
3. **post**: Specific guidelines for social media posts

Each category should have 3-5 specific, actionable style guidelines that capture their unique voice and communication patterns.

Examples of good style guidelines:
- "Uses technical terminology accurately but explains complex concepts in accessible terms"
- "Frequently asks follow-up questions to better understand the other person's perspective"
- "Tends to use concrete examples and analogies to illustrate points"
- "Maintains a conversational tone even when discussing serious topics"

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  const response = await callLLM<z.infer<typeof styleResponseSchema>>(prompt, {
    apiKey: process.env.ANTHROPIC_API_KEY!,
    maxTokens: 3000,
    zodSchema: styleResponseSchema,
  })

  if (
    !response ||
    (response.all?.length === 0 && response.chat?.length === 0 && response.post?.length === 0)
  ) {
    throw new GenerationError("style")
  }

  // Add LinkedIn-specific restrictions if this is LinkedIn onboarding
  if (isLinkedIn) {
    // Add restrictions to all style arrays
    if (!response.all.some((style) => style.toLowerCase().includes("hashtag"))) {
      response.all.push("Don't use hashtags")
    }
    if (!response.all.some((style) => style.toLowerCase().includes("emoji"))) {
      response.all.push("Don't use emojis")
    }

    // Add professional LinkedIn-specific guidelines to post style
    if (!response.post.some((style) => style.toLowerCase().includes("professional"))) {
      response.post.push("Maintains professional tone appropriate for LinkedIn")
    }
    if (!response.post.some((style) => style.toLowerCase().includes("hashtag"))) {
      response.post.push("Don't use hashtags")
    }
    if (!response.post.some((style) => style.toLowerCase().includes("emoji"))) {
      response.post.push("Don't use emojis")
    }

    // Add conversational guidelines for chat
    if (!response.chat.some((style) => style.toLowerCase().includes("hashtag"))) {
      response.chat.push("Don't use hashtags")
    }
    if (!response.chat.some((style) => style.toLowerCase().includes("emoji"))) {
      response.chat.push("Don't use emojis")
    }
  }

  return {
    all: response.all,
    chat: response.chat,
    post: response.post,
  }
}
