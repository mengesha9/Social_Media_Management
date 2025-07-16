import z from "zod"
import logger from "@squib/logger"
import callLLM from "@squib/llm"
import { ANTHROPIC_KEY } from "../index"
import { MemoryAdapter } from "../memory/MemoryAdapter"

type GeneratedReply = {
  originalPost: string
  reply: string
  thought: string
  selectedAdjective: string
  selectedTopic: string
}

type CharacterFile = {
  system: string
  bio: string[]
  lore: string[]
  knowledge: string[]
  messageExamples: any[][]
  postExamples: string[]
  topics: string[]
  style: {
    all: string[]
    chat: string[]
    post: string[]
  }
  adjectives: string[]
}

const CONFIG = {
  postGeneration: {
    parallelGenerations: 3,
  },
  llmProvider: "anthropic",
}

function getRandomElement<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)]
}

// Generate random post scenarios for the character to reply to
function generateRandomPostScenarios(characterFile: CharacterFile): string[] {
  const scenarios = [
    `What's the best advice you've ever received about ${getRandomElement(characterFile.topics)}?`,
    `I'm struggling with ${getRandomElement(characterFile.topics)}. Any tips?`,
    `Hot take: ${getRandomElement(characterFile.topics)} is overrated. Thoughts?`,
    `Just started learning about ${getRandomElement(characterFile.topics)}. Where should I begin?`,
    `Anyone else think ${getRandomElement(characterFile.topics)} is getting too complicated?`,
    `What's one thing you wish people knew about ${getRandomElement(characterFile.topics)}?`,
    `Can someone explain ${getRandomElement(characterFile.topics)} in simple terms?`,
    `Unpopular opinion: ${getRandomElement(characterFile.topics)} isn't as important as people think`,
    `What are your thoughts on the future of ${getRandomElement(characterFile.topics)}?`,
    `I just had a breakthrough with ${getRandomElement(characterFile.topics)}! Anyone else experienced this?`,
    `Why is ${getRandomElement(characterFile.topics)} so difficult to understand?`,
    `Share your best ${getRandomElement(characterFile.topics)} resource`,
    `What's the biggest misconception about ${getRandomElement(characterFile.topics)}?`,
    `How has ${getRandomElement(characterFile.topics)} changed your life?`,
    `Is ${getRandomElement(characterFile.topics)} worth the hype?`,
    `The state of ${getRandomElement(characterFile.topics)} in 2024 is wild`,
    `Remember when ${getRandomElement(characterFile.topics)} was simple?`,
    `Why does everyone gatekeep ${getRandomElement(characterFile.topics)}?`,
    `${getRandomElement(characterFile.topics)} changed my perspective on everything`,
    `Controversial: ${getRandomElement(characterFile.topics)} might be reaching its limits`,
  ]

  return scenarios
}

export class OnboardingReplyGenerationService {
  private memoryAdapter: MemoryAdapter

  constructor() {
    this.memoryAdapter = new MemoryAdapter()
  }

  async generateReplies(
    characterFile: CharacterFile,
    n: number,
    typicalReplyLength?: [number, number],
    agentId?: string,
  ): Promise<GeneratedReply[]> {
    try {
      if (!characterFile) {
        return [] as GeneratedReply[]
      }

      if (n <= 0) {
        return [] as GeneratedReply[]
      }

      // Calculate character limits - add some buffer to prevent consistent failures
      const minLength = typicalReplyLength ? Math.max(20, typicalReplyLength[0] * 4) : 60
      const maxLength = typicalReplyLength ? Math.min(250, typicalReplyLength[1] * 4 + 20) : 200
      const model = CONFIG.llmProvider

      logger.info(
        `Generating ${n} replies using ${model} (${minLength}-${maxLength} chars) with ${CONFIG.postGeneration.parallelGenerations} parallel generations`,
      )

      const generatedReplies: GeneratedReply[] = []
      const postScenarios = generateRandomPostScenarios(characterFile)
      const parallelGenerations = CONFIG.postGeneration.parallelGenerations

      // Calculate batches for parallel processing
      const totalBatches = Math.ceil(n / parallelGenerations)

      for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
        const startIndex = batchIndex * parallelGenerations
        const endIndex = Math.min(startIndex + parallelGenerations, n)
        const batchSize = endIndex - startIndex

        logger.info(`Generating batch ${batchIndex + 1}/${totalBatches} (${batchSize} replies)`)

        // Create array of promises for this batch
        const batchPromises = Array.from({ length: batchSize }, async (_, i) => {
          const globalIndex = startIndex + i
          const selectedAdjective = getRandomElement(characterFile.adjectives)
          const selectedTopic = getRandomElement(characterFile.topics)
          const originalPost = getRandomElement(postScenarios)

          logger.info(
            `Reply ${globalIndex + 1}: Using adjective "${selectedAdjective}" responding to "${originalPost.substring(0, 50)}..."`,
          )

          const prompt = `# Task: Create a reply in the voice and style of a persona responding to a social media post.

**CRITICAL REQUIREMENT: Your reply MUST be between ${minLength} and ${maxLength} characters. This is absolutely mandatory.**

Example task outputs:
1. Replying to a post about career advice
<root>
  <thought>This person is asking for career advice, I should share something helpful based on my experience while being encouraging</thought>
  <reply>Focus on building real skills, not just collecting certifications. The market rewards problem-solvers.</reply>
</root>

2. Replying to a post about technology complexity
<root>
  <thought>They seem frustrated with technology complexity, I can relate and offer perspective from my own journey</thought>
  <reply>I felt the same way when I started. Break it down into smaller pieces - it gets easier with practice.</reply>
</root>

3. Replying to a controversial opinion
<root>
  <thought>This is a hot take but I can engage thoughtfully while sharing my perspective</thought>
  <reply>Interesting perspective! I've found it depends on how you approach it. Context matters a lot here.</reply>
</root>

# About the persona
## The persona's bio: ${characterFile.bio.join(", ")}
## The persona's backstory and background: ${characterFile.lore.join(", ")}
## The persona could be described as: ${characterFile.adjectives.join(", ")}
## The persona knows about: ${characterFile.knowledge.join(", ")}

# Reply style for the persona:
${characterFile.style.chat.join(", ")}, ${characterFile.style.all.join(", ")}

# Example conversations the persona has had:
${characterFile.messageExamples
  .map((conversation) => conversation.map((msg) => `${msg.name}: ${msg.content.text}`).join("\n"))
  .slice(0, 3)
  .join("\n\n")}

# Original post to reply to:
"${originalPost}"

Write a reply from the persona that naturally embodies their ${selectedAdjective} personality while engaging with the topic of ${selectedTopic} if relevant. The reply should feel authentic to their voice and communication style.

Focus on:
- Writing in the persona's authentic voice and style
- Naturally incorporating their '${selectedAdjective}' personality trait
- Engaging meaningfully with the original post
- Matching the tone and style of their conversation examples
- **KEEPING THE REPLY BETWEEN ${minLength} AND ${maxLength} CHARACTERS**

Do not:
- Force topics that don't fit naturally
- Be overly promotional or sales-focused
- Include hashtags unless they naturally fit
- Mention the adjective or topic directly
- Write replies longer than ${maxLength} characters or shorter than ${minLength} characters

The reply must be between ${minLength} and ${maxLength} characters. It cannot exceed ${maxLength} characters, and it cannot be less than ${minLength} characters.

Your response should be helpful, genuine, and conversational. Brief, concise statements only. The total character count MUST be between ${minLength} and ${maxLength} characters.

Your output should be formatted in JSON like this:
<root>
  <thought>Your thought process here</thought>
  <reply>Your reply text here</reply>
</root>

The "reply" field should be the actual reply you want to send.
The "thought" field should explain your thinking and how you're embodying the ${selectedAdjective} trait.
Your response should ONLY contain the XML block.`

          const replyResponseSchema = z.object({
            thought: z.string(),
            reply: z.string(),
          })

          const replyResponse = await callLLM<z.infer<typeof replyResponseSchema>>(prompt, {
            apiKey: ANTHROPIC_KEY,
            maxTokens: 2000,
            zodSchema: replyResponseSchema,
            maxTimeout: 180000,
          })

          if (!replyResponse) {
            logger.error(`[Generate Replies] Couldn't generate reply ${globalIndex + 1}`)
            return null
          }

          // Check character limits
          if (replyResponse.reply.length < minLength || replyResponse.reply.length > maxLength) {
            logger.error(
              `[Generate Replies] Reply ${globalIndex + 1} length ${replyResponse.reply.length} outside bounds (${minLength}-${maxLength})`,
            )
            return null
          }

          logger.info(`Successfully generated reply ${globalIndex + 1}`)

          return {
            originalPost,
            reply: replyResponse.reply,
            thought: replyResponse.thought,
            selectedAdjective,
            selectedTopic,
          }
        })

        // Execute batch in parallel and collect results
        const batchResults = await Promise.all(batchPromises)

        // Filter out null results and add to generatedReplies
        const successfulReplies = batchResults.filter((result) => result !== null) as GeneratedReply[]
        generatedReplies.push(...successfulReplies)
      }

      // Save replies as memories if agentId is provided
      if (agentId) {
        await this.saveRepliesAsMemories(generatedReplies, agentId)
      }

      logger.info(
        `Reply generation completed: ${generatedReplies.length}/${n} successful (using ${parallelGenerations} parallel generations)`,
      )

      return generatedReplies
    } catch (error) {
      logger.error(`[Generate Replies] Error generating replies: ${error}`)
      return [] as GeneratedReply[]
    }
  }

  private async saveRepliesAsMemories(replies: GeneratedReply[], agentId: string): Promise<void> {
    try {
      logger.info(`Saving ${replies.length} onboarding replies as memories`)

      const memoryPromises = replies.map(async (reply) => {
        return this.memoryAdapter.createMemory({
          agentId,
          type: "interaction",
          content: {
            text: reply.reply,
            metadata: {
              originalPost: reply.originalPost,
              thought: reply.thought,
              selectedAdjective: reply.selectedAdjective,
              selectedTopic: reply.selectedTopic,
              source: "onboarding_generation",
              generationType: "reply",
              actionType: "reply",
            },
          },
          context: {
            id: `onboarding_reply_${Date.now()}`,
            platform: "twitter",
            type: "conversation",
            metadata: {
              topic: reply.selectedTopic,
              adjective: reply.selectedAdjective,
              phase: "onboarding",
              originalPost: reply.originalPost,
            },
          },
          importance: 1.4, // Slightly lower than posts but still high for onboarding
          generateEmbedding: true,
        })
      })

      await Promise.allSettled(memoryPromises)
      logger.info(`Successfully saved ${replies.length} onboarding replies as memories`)
    } catch (error) {
      logger.error("Error saving replies as memories:", error)
      // Don't throw - memory saving shouldn't fail the generation process
    }
  }
} 