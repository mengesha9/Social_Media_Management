import z from "zod"
import callLLM from "@squib/llm"
import { CharacterFileData } from "../createInitialCharacterFile"
import { MessageExample } from "@squib/db"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

const messageExamplesResponseSchema = z.array(
  z.array(
    z.object({
      name: z.string(),
      content: z.object({
        text: z.string(),
      }),
    }),
  ),
)

// Helper function to detect LinkedIn onboarding from form data
function isLinkedInOnboarding(user: any): boolean {
  if (!user?.onboarding) return false
  
  const onboarding = user.onboarding
  
  // Check for LinkedIn-specific onboarding fields that indicate form-based LinkedIn flow
  return !!(
    (onboarding as any).linkedinInfluencers ||
    (onboarding as any).linkedinContentTypes ||
    (onboarding as any).linkedinPostingFrequency ||
    // Also check for existing LinkedIn URL as a fallback
    onboarding.linkedinUrl
  )
}

export default async function generateMessageExamples(data: CharacterFileData) {
  // Skip message examples for LinkedIn agents - they don't reply to posts
  if (isLinkedInOnboarding(data.user)) {
    console.log("[Generate Message Examples] Skipping message examples for LinkedIn agent - LinkedIn agents don't reply to posts")
    return []
  }
  const promptData = {
    name: data.user.onboarding.name,
    personalOrBrand: data.user.onboarding.personalOrBrand,
    overallGoals: data.user.onboarding.overallGoals,
    audienceTarget: data.user.onboarding.audienceTarget,
    serviceDescription: data.user.onboarding.serviceDescription,
    typicalReplyLength: data.user.onboarding.typicalReplyLength,
    tweets: null as string[] | null,
    personalityTraits: {
      humor: data.user.onboarding.humorScale,
      sarcasm: data.user.onboarding.sarcasmScale,
      empathy: data.user.onboarding.empathyScale,
      humility: data.user.onboarding.humilityScale,
    },
    fileMessageExamples: data.files.messageExamples,
  }

  if (data.tweets && data.tweets.length > 0) {
    promptData.tweets = data.tweets.flatMap((tweet) => tweet.selectedTweets).slice(0, 15) // Limit for prompt length
  }

  const replyLengthMin = promptData.typicalReplyLength[0] * 4 // Convert to character count
  const replyLengthMax = promptData.typicalReplyLength[1] * 4

  const prompt = `Generate realistic conversation examples for ${promptData.name}. These will show how they interact in conversations and respond to different types of messages.

Context about ${promptData.name}:
- This is for a ${promptData.personalOrBrand} brand
- Goals: ${promptData.overallGoals.join(", ")}
- Target audience: ${promptData.audienceTarget || "General"}
- Service: ${promptData.serviceDescription || "Not specified"}
- Typical reply length: ${replyLengthMin}-${replyLengthMax} characters

Personality traits (scale 0-100):
- Humor: ${promptData.personalityTraits.humor}
- Sarcasm: ${promptData.personalityTraits.sarcasm}
- Empathy: ${promptData.personalityTraits.empathy}
- Humility: ${promptData.personalityTraits.humility}

${
  promptData.tweets
    ? `Examples of their writing style:
${promptData.tweets.slice(0, 8).join("\n")}`
    : ""
}

${
  promptData.fileMessageExamples && promptData.fileMessageExamples.length > 0
    ? `${promptData.name} added these files that contain conversation examples:
    
${promptData.fileMessageExamples.map((file, index) => {
  return `
    File ${index + 1} Summary: ${file.summary}
    File ${index + 1} Conversation Examples: ${file.examples.length} conversations
  `
})}`
    : ""
}

Generate 3-4 conversation examples. Each conversation should be 2-4 exchanges and show different interaction patterns:
1. Someone asking for advice/help
2. A casual discussion about their expertise area
3. Someone commenting on their content
4. A networking/professional conversation

Each conversation should:
- Feel natural and authentic to their personality
- Match their reply length preferences
- Reflect their personality traits appropriately
- Show their expertise and communication style
- Be relevant to their goals and audience

Format each conversation as an array of message objects.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.
`

  const response = await callLLM<MessageExample[][]>(prompt, {
    apiKey: ANTHROPIC_CHAR_KEY,
    maxTokens: 3000,
    zodSchema: messageExamplesResponseSchema,
  })
  if (!response) {
    console.log("[Generate Message Examples] Failed to generate message examples")
    return []
  }
  return response
}
