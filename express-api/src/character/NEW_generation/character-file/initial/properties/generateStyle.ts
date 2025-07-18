import z from "zod"
import callLLM from "@squib/llm"
import { CharacterFileData, GenerationError } from "../createInitialCharacterFile"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

type StyleData = {
  all: string[]
  chat: string[]
  post: string[]
}

const styleResponseSchema = z.object({
  all: z.array(z.string()),
  chat: z.array(z.string()),
  post: z.array(z.string()),
})

// Helper function to detect LinkedIn onboarding from form data
function isLinkedInOnboarding(user: any): boolean {
  const onboarding = user.onboarding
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
    name: data.user.onboarding.name,
    tweets: null as string[] | null,
    personalityTraits: {
      humor: data.user.onboarding.humorScale,
      sarcasm: data.user.onboarding.sarcasmScale,
      imagination: data.user.onboarding.imaginationScale,
      optimism: data.user.onboarding.optimismScale,
      empathy: data.user.onboarding.empathyScale,
      humility: data.user.onboarding.humilityScale,
    },
    phrases: data.user.onboarding.phrases,
    additionalVoiceInfo: data.user.onboarding.additionalVoiceInfo,
    typicalPostLength: data.user.onboarding.typicalPostLength,
    typicalReplyLength: data.user.onboarding.typicalReplyLength,
    fileStyle: data.files.style,
  }

  if (data.tweets && data.tweets.length > 0) {
    promptData.tweets = data.tweets.flatMap((tweet) => tweet.selectedTweets).slice(0, 20) // Limit for prompt length
  }

  // Check if this is LinkedIn onboarding
  const isLinkedIn = isLinkedInOnboarding(data.user)
  const platformContext = isLinkedIn ? "LinkedIn" : "Twitter"
  const platformSpecificGuidelines = isLinkedIn 
    ? "IMPORTANT: This is for LinkedIn content. Professional tone is required. Do not use hashtags or emojis in posts."
    : "This is for Twitter content. Social media conventions apply."

  const prompt = `Analyze the writing style of ${promptData.name} and generate style guidelines that capture how they communicate. These will be used to maintain consistency in their AI persona on ${platformContext}.

${platformSpecificGuidelines}

Available data:
${
  promptData.tweets
    ? `Examples of their writing:
${promptData.tweets.join("\n")}`
    : "No writing samples available"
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

${
  promptData.fileStyle && promptData.fileStyle.length > 0
    ? `${promptData.name} added these files that contain style-related information:
    
${promptData.fileStyle.map((file, index) => {
  return `
    File ${index + 1} Summary: ${file.summary}
    File ${index + 1} Style Guidelines:
    - General: ${file.style.all.join(", ")}
    - Chat: ${file.style.chat.join(", ")}
    - Post: ${file.style.post.join(", ")}
  `
})}`
    : ""
}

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

  const response = await callLLM<StyleData>(prompt, {
    apiKey: ANTHROPIC_CHAR_KEY,
    maxTokens: 3000,
    zodSchema: styleResponseSchema,
  })
  
  if (
    !response ||
    (response.all?.length === 0 && response.chat?.length === 0 && response.post?.length === 0)
  ) {
    throw new GenerationError("[Generate Style] Failed to generate style")
  }

  // Add LinkedIn-specific restrictions if this is LinkedIn onboarding
  if (isLinkedIn) {
    // Add restrictions to all style arrays
    if (!response.all.some(style => style.toLowerCase().includes("hashtag"))) {
      response.all.push("Don't use hashtags")
    }
    if (!response.all.some(style => style.toLowerCase().includes("emoji"))) {
      response.all.push("Don't use emojis")
    }
    
    // Add professional LinkedIn-specific guidelines to post style
    if (!response.post.some(style => style.toLowerCase().includes("professional"))) {
      response.post.push("Maintains professional tone appropriate for LinkedIn")
    }
    if (!response.post.some(style => style.toLowerCase().includes("hashtag"))) {
      response.post.push("Don't use hashtags")
    }
    if (!response.post.some(style => style.toLowerCase().includes("emoji"))) {
      response.post.push("Don't use emojis")
    }
    
    // Add conversational guidelines for chat
    if (!response.chat.some(style => style.toLowerCase().includes("hashtag"))) {
      response.chat.push("Don't use hashtags")
    }
    if (!response.chat.some(style => style.toLowerCase().includes("emoji"))) {
      response.chat.push("Don't use emojis")
    }
  }

  return {
    all: response.all,
    chat: response.chat,
    post: response.post,
  }
}