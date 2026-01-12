import { MessageExample } from "@squib/db"
import callLLM from "@squib/llm"
import z from "zod"
import { CharacterFileData, GenerationError } from "../client"

const messageExampleSchema = z.object({
  user: z.string(),
  content: z.object({
    text: z.string(),
  }),
})

const messageExamplesResponseSchema = z.array(z.array(messageExampleSchema))

export default async function generateMessageExamples(data: CharacterFileData) {
  const promptData = {
    name: data.onboarding.name,
    personalOrBrand: data.onboarding.personalOrBrand,
    typicalReplyLength: data.onboarding.typicalReplyLength,
    empathyLevel: data.onboarding.empathyScale,
    humorLevel: data.onboarding.humorScale,
    professionalContext: null as string | null,
    topics: [] as string[],
  }

  // Get professional context from LinkedIn or onboarding
  if (data.linkedinProfile) {
    promptData.professionalContext = data.linkedinProfile.position || data.linkedinProfile.about
  } else if (data.onboarding.shortDescription) {
    promptData.professionalContext = data.onboarding.shortDescription
  }

  // Extract common topics from posts
  const allPosts = [
    ...(data.twitterData?.flatMap((result) => result.tweets.map((tweet) => tweet.fullText)) || []),
    ...(data.linkedinTimeline?.map((post) => post.post_text).filter(Boolean) || []),
  ]

  // Simple topic extraction for conversation starters
  if (allPosts.length > 0) {
    const topics = new Set<string>()
    const topicKeywords = [
      "AI",
      "technology",
      "business",
      "leadership",
      "innovation",
      "growth",
      "strategy",
      "data",
      "digital",
      "future",
      "team",
      "product",
      "marketing",
      "design",
      "engineering",
      "startup",
      "enterprise",
      "customer",
      "success",
      "development",
    ]

    allPosts.forEach((post) => {
      topicKeywords.forEach((keyword) => {
        if (post?.toLowerCase().includes(keyword.toLowerCase())) {
          topics.add(keyword)
        }
      })
    })

    promptData.topics = Array.from(topics).slice(0, 5)
  }

  const characterCount = `${promptData.typicalReplyLength[0] * 4}-${promptData.typicalReplyLength[1] * 4} characters`

  const prompt = `Generate example conversations for ${promptData.name}'s AI persona. These should demonstrate how they interact in direct messages or chat.

Character context:
- Name: ${promptData.name}
- Type: ${promptData.personalOrBrand === "personal" ? "Personal brand" : "Company/Organization"}
${promptData.professionalContext ? `- Professional context: ${promptData.professionalContext}` : ""}
- Typical reply length: ${characterCount}
- Empathy level: ${promptData.empathyLevel}/100
- Humor level: ${promptData.humorLevel}/100
${promptData.topics.length > 0 ? `- Common topics: ${promptData.topics.join(", ")}` : ""}

Generate 8-10 conversation examples where:
- Each conversation has 2-4 message exchanges
- The first message is from "{{user1}}" 
- ${promptData.name} responds as themselves
- Conversations cover different scenarios (questions, discussions, advice, etc.)
- Responses match their personality traits and professional expertise
- Reply lengths align with their typical style

Format each conversation as an array of message objects with:
- "user": either "{{user1}}" or "${promptData.name}"
- "content": { "text": "the message text" }

Example structure:
[
  [
    {"user": "{{user1}}", "content": {"text": "What's your take on AI in healthcare?"}},
    {"user": "${promptData.name}", "content": {"text": "I believe AI has tremendous potential in healthcare..."}}
  ],
  [
    {"user": "{{user1}}", "content": {"text": "How do you stay motivated?"}},
    {"user": "${promptData.name}", "content": {"text": "Great question! For me, it's about..."}},
    {"user": "{{user1}}", "content": {"text": "That's inspiring, thanks!"}},
    {"user": "${promptData.name}", "content": {"text": "Happy to help! Feel free to reach out anytime."}}
  ]
]

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  const response = await callLLM<MessageExample[][]>(prompt, {
    apiKey: process.env.CEREBRAS_API_KEY!,
    provider: "cerebras",
    maxTokens: 5000,
    maxTimeout: 60000,
    zodSchema: messageExamplesResponseSchema,
  })

  if (!response || response.length === 0) {
    throw new GenerationError("message examples")
  }

  return response
}
