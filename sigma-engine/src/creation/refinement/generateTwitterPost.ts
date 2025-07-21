import { CharacterFile, CharacterFileData } from "../client"
import { InferSelectModel, charactersTable } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import z from "zod"

const postSchema = z.object({
  post: z.string(),
  thought: z.string(),
})

/**
 * Generate a Twitter post using the character file
 * This mimics the actual Twitter post generation but simplified for refinement
 */
export default async function generateTwitterPost(
  characterFile: CharacterFile,
  characterData: CharacterFileData
): Promise<string> {
  try {
    // Select random topic and adjective
    const selectedTopic = characterFile.topics?.[Math.floor(Math.random() * characterFile.topics.length)]
    const selectedAdjective = characterFile.adjectives?.[Math.floor(Math.random() * characterFile.adjectives.length)]

    // Build the prompt similar to the actual Twitter post generation
    const prompt = buildPostGenerationPrompt(
      characterFile,
      characterData.onboarding.name,
      selectedTopic,
      selectedAdjective
    )

    // Generate post using LLM
    const response = await callLLM<z.infer<typeof postSchema>>(prompt, {
      apiKey: process.env.ANTHROPIC_API_KEY!,
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 1000,
      temperature: 0.8,
      zodSchema: postSchema,
    })

    if (!response || !response.post) {
      throw new Error("Invalid response from LLM")
    }

    const generatedPost = response.post.trim()

    // Validate post length (Twitter's 280 character limit)
    if (generatedPost.length > 280) {
      // Retry with explicit length constraint
      const retryResponse = await callLLM<z.infer<typeof postSchema>>(
        prompt + "\n\nIMPORTANT: The post MUST be under 280 characters.",
        {
          apiKey: process.env.ANTHROPIC_API_KEY!,
          provider: "anthropic",
          modelSize: "large",
          maxTokens: 1000,
          temperature: 0.8,
          zodSchema: postSchema,
        }
      )

      if (retryResponse && retryResponse.post && retryResponse.post.length <= 280) {
        return retryResponse.post.trim()
      }
    }

    return generatedPost

  } catch (error) {
    logger.error("[generateTwitterPost] Error generating post:", error)
    throw error
  }
}

function buildPostGenerationPrompt(
  characterFile: CharacterFile,
  characterName: string,
  selectedTopic: string | undefined,
  selectedAdjective: string | undefined
): string {
  const bioText = characterFile.bio.join(" ")
  const loreText = characterFile.lore.join(" ")
  const topicsText = selectedTopic || characterFile.topics.join(", ")
  const adjectivesText = selectedAdjective || characterFile.adjectives.join(", ")
  const postExamples = characterFile.postExamples.slice(0, 3).join("\n- ")

  // Get style guidelines
  const styleAll = characterFile.style.all.join(", ")
  const stylePost = characterFile.style.post.join(", ")

  return `You are ${characterName}, creating a Twitter post that reflects your unique voice and perspective.

<character>
<name>${characterName}</name>
<bio>${bioText}</bio>
<lore>${loreText}</lore>
<topics>${topicsText}</topics>
<adjectives>${adjectivesText}</adjectives>
<style_guidelines>${styleAll} ${stylePost}</style_guidelines>
</character>

<post_examples>
${postExamples}
</post_examples>

<task>
Create a post about "${selectedTopic || "any topic from your interests"}" with a ${selectedAdjective || "natural"} tone/perspective.
</task>

<requirements>
- Write a Twitter post in ${characterName}'s voice and style
- The post should be engaging and authentic to the character
- Use insights from your bio, lore, and areas of expertise
- Keep it concise and impactful for Twitter
- Length: 60-280 characters (Twitter has strict limits)
- DO NOT copy or closely paraphrase the example posts
- First think about what you want to communicate, then write the post
- Make every character count - Twitter posts should be punchy and memorable
</requirements>

Respond with your post and thought process.`
}