import CHARACTER_GEN_CONFIG from "../../../character-gen-config"
import callLLMWithRetry from "../../../utils/callLLMWithRetry"
import { CharacterFileData } from "../createInitialCharacterFile"

type MessageExample = {
  user: string
  content: { text: string }
}

export default async function generateMessageExamples(data: CharacterFileData) {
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
  }

  if (data.tweets && data.tweets.length > 0) {
    promptData.tweets = data.tweets
      .flatMap((tweet) => tweet.selectedTweets)
      .slice(0, 15) // Limit for prompt length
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

IMPORTANT: Return ONLY a valid JSON array of conversation arrays. Each conversation is an array of messages with "user" and "content" fields. Format:
[
  [
    {"user": "user1", "content": {"text": "Hey, I'm struggling with..."}},
    {"user": "${promptData.name}", "content": {"text": "I understand that feeling..."}}
  ],
  [
    {"user": "user2", "content": {"text": "Great post about..."}},
    {"user": "${promptData.name}", "content": {"text": "Thanks! I think..."}}
  ]
]`

  const response = await callLLMWithRetry<MessageExample[][]>(prompt, 3000)
  if (!response) {
    console.log(
      "[Generate Message Examples] Failed to generate message examples"
    )
    return []
  }
  return response
}
