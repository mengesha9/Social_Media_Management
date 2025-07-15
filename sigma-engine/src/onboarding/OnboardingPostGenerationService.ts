import z from "zod"
import logger from "@squib/logger"
import callLLM from "@squib/llm"
import { ANTHROPIC_KEY } from "../index"

type GeneratedPost = {
  post: string
  thought: string
  imagePrompt?: string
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

export class OnboardingPostGenerationService {
  async generatePosts(
    characterFile: CharacterFile,
    n: number,
    typicalPostLength?: [number, number],
  ): Promise<GeneratedPost[]> {
    try {
      logger.info(`Generating ${n} posts for onboarding`)

      // Calculate batches for parallel processing
      const batchSize = CONFIG.postGeneration.parallelGenerations
      const batches = Math.ceil(n / batchSize)
      const allPosts: GeneratedPost[] = []

      for (let i = 0; i < batches; i++) {
        const remainingPosts = n - allPosts.length
        const currentBatchSize = Math.min(batchSize, remainingPosts)
        
        const batchPromises = Array.from({ length: currentBatchSize }, () =>
          this.generateSinglePost(characterFile, typicalPostLength)
        )
        
        const batchResults = await Promise.allSettled(batchPromises)
        
        for (const result of batchResults) {
          if (result.status === "fulfilled") {
            allPosts.push(result.value)
          } else {
            logger.error("Failed to generate post:", result.reason)
          }
        }
      }

      logger.info(`Successfully generated ${allPosts.length} posts`)
      return allPosts
    } catch (error) {
      logger.error("Error in post generation:", error)
      throw error
    }
  }

  private async generateSinglePost(
    characterFile: CharacterFile,
    typicalPostLength?: [number, number],
  ): Promise<GeneratedPost> {
    const selectedAdjective = this.getRandomElement(characterFile.adjectives)
    const selectedTopic = this.getRandomElement(characterFile.topics)
    
    const postLengthGuide = typicalPostLength
      ? `The post should be roughly ${typicalPostLength[0]}-${typicalPostLength[1]} characters long.`
      : "The post should be a typical social media post length."

    const prompt = `
You are creating a social media post for a character with the following characteristics:

BIO: ${characterFile.bio.join(" ")}

LORE: ${characterFile.lore.join(" ")}

KNOWLEDGE AREAS: ${characterFile.knowledge.join(", ")}

STYLE EXAMPLES: ${characterFile.postExamples.join("\n")}

STYLE GUIDELINES: ${characterFile.style.post.join(", ")}

TOPIC: ${selectedTopic}
ADJECTIVE TO EMBODY: ${selectedAdjective}

Create a post that:
1. Embodies the "${selectedAdjective}" adjective
2. Relates to the topic "${selectedTopic}"
3. Matches the character's style and voice
4. ${postLengthGuide}

Also provide:
- A brief thought process explaining why you chose this approach
- An image prompt that would accompany this post (optional)

Respond in JSON format:
{
  "post": "the actual post content",
  "thought": "your thought process",
  "imagePrompt": "description for image (optional)"
}
    `

    const schema = z.object({
      post: z.string(),
      thought: z.string(),
      imagePrompt: z.string().optional(),
    })

    const response = await callLLM(prompt, {
      provider: "anthropic",
      modelSize: "medium",
      apiKey: ANTHROPIC_KEY,
      zodSchema: schema,
    }) as z.infer<typeof schema>

    return {
      post: response.post,
      thought: response.thought,
      imagePrompt: response.imagePrompt,
      selectedAdjective,
      selectedTopic,
    }
  }

  private getRandomElement<T>(array: T[]): T {
    return array[Math.floor(Math.random() * array.length)]
  }
}