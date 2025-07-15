import z from "zod"
import { CharacterFile } from "../character-file/initial/createInitialCharacterFile"
import CHARACTER_GEN_CONFIG from "../character-gen-config"
import callLLM from "@squib/llm"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

type GeneratedPost = {
  post: string
  thought: string
  imagePrompt?: string
  selectedAdjective: string
  selectedTopic: string
}

export default async function generatePosts(
  characterFile: CharacterFile,
  n: number,
  typicalPostLength?: [number, number],
) {
  try {
    if (!characterFile) {
      return [] as GeneratedPost[]
    }

    if (n <= 0) {
      return [] as GeneratedPost[]
    }

    // Calculate character limits
    const minLength = typicalPostLength ? typicalPostLength[0] * 4 : 60
    const maxLength = typicalPostLength ? typicalPostLength[1] * 4 : 280
    const model = CHARACTER_GEN_CONFIG.llmProvider

    console.log(
      `Generating ${n} posts using ${model} (${minLength}-${maxLength} chars) with ${CHARACTER_GEN_CONFIG.postGeneration.parallelGenerations} parallel generations`,
    )

    const generatedPosts: GeneratedPost[] = []
    const parallelGenerations = CHARACTER_GEN_CONFIG.postGeneration.parallelGenerations

    // Calculate batches for parallel processing
    const totalBatches = Math.ceil(n / parallelGenerations)

    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
      const startIndex = batchIndex * parallelGenerations
      const endIndex = Math.min(startIndex + parallelGenerations, n)
      const batchSize = endIndex - startIndex

      console.log(`Generating batch ${batchIndex + 1}/${totalBatches} (${batchSize} posts)`)

      // Create array of promises for this batch
      const batchPromises = Array.from({ length: batchSize }, async (_, i) => {
        const globalIndex = startIndex + i

        const selectedAdjective =
          characterFile.adjectives[Math.floor(Math.random() * characterFile.adjectives.length)]
        const selectedTopic =
          characterFile.topics[Math.floor(Math.random() * characterFile.topics.length)]

        const prompt = `# Task: Create a post in the voice and style and perspective of a persona.

Example task outputs:
1. A post about the importance of AI in our lives
<root>
  <thought>I am thinking about writing a post about the importance of AI in our lives</thought>
  <post>AI is changing the world and it is important to understand how it works</post>
  <imagePrompt>A futuristic cityscape with flying cars and people using AI to do things</imagePrompt>
</root>

2. A post about dogs
<root>
  <thought>I am thinking about writing a post about dogs</thought>
  <post>Dogs are man's best friend and they are loyal and loving</post>
  <imagePrompt>A dog playing with a ball in a park</imagePrompt>
</root>

3. A post about finding a new job
<root>
  <thought>Getting a job is hard, I bet there's a good tweet in that</thought>
  <post>Just keep going!</post>
  <imagePrompt>A person looking at a computer screen with a job search website</imagePrompt>
</root>

# About the persona
## The persona's bio: ${characterFile.bio.join(", ")}
## The persona's backstory and background: ${characterFile.lore.join(", ")}
## The persona could be described as: ${characterFile.adjectives.join(", ")}
## The persona knows about: ${characterFile.knowledge.join(", ")}

# Post directions for the persona:
${characterFile.style.post.join(", ")}, ${characterFile.style.all.join(", ")}

# Some example posts from the persona:
${
  characterFile.postExamples.length > 8
    ? characterFile.postExamples
        .sort(() => 0.5 - Math.random())
        .slice(0, 8)
        .map((example) => `- ${example}`)
        .join("\n")
    : characterFile.postExamples.map((example) => `- ${example}`).join("\n")
}

# Topics the persona often discusses:
${characterFile.topics.join(", ")}

Write a post from the perspective of the persona that naturally embodies their ${selectedAdjective} nature while discussing something related to ${selectedTopic}. The post should feel authentic to how the persona would naturally express themselves.

Focus on:
- Writing in the persona's authentic voice and style
- Naturally incorporating their '${selectedAdjective}' personality trait
- Discussing ${selectedTopic} if it fits naturally, or pivoting to related interests
- Matching the tone and style of the persona's example posts

Do not:
- Force the adjective or topic if it feels unnatural
- Mention the adjective or topic directly
- Add commentary or acknowledge this request

The post must be between ${minLength} and ${maxLength} characters. It cannot exceed ${maxLength} characters, and it cannot be less than ${minLength} characters.

Your response should not contain any questions. Brief, concise statements only. The total character count MUST be between ${minLength} and ${maxLength} characters. No emojis. Use \\n\\n (double spaces) between statements if there are multiple statements in your response.

Your output should be formatted in JSON like this:
<root>
  <thought>Your thought here</thought>
  <post>Your post text here</post>
  <imagePrompt>Optional image prompt here</imagePrompt>
</root>

The "post" field should be the post you want to send. Do not including any thinking or internal reflection in the "post" field.
The "imagePrompt" field is optional and should be a prompt for an image that is relevant to the post. It should be a single sentence that captures the essence of the post. ONLY USE THIS FIELD if it makes sense that the post would benefit from an image.
The "thought" field should be a short description of what the agent is thinking about before responding, including how they're embodying their ${selectedAdjective} trait in this post.
Your response should ONLY contain the XML block.`

        const postResponseSchema = z.object({
          thought: z.string(),
          post: z.string(),
          imagePrompt: z.string().optional(),
        })

        const postResponse = await callLLM<z.infer<typeof postResponseSchema>>(prompt, {
          apiKey: ANTHROPIC_CHAR_KEY,
          maxTokens: 2000,
          zodSchema: postResponseSchema,
          maxTimeout: 180000,
        })

        if (!postResponse) {
          console.error(`[Generate Posts] Couldn't generate post ${globalIndex + 1}`)
          return null
        }

        return {
          post: postResponse.post,
          thought: postResponse.thought,
          imagePrompt: postResponse.imagePrompt,
          selectedAdjective,
          selectedTopic,
        }
      })

      // Execute batch in parallel and collect results
      const batchResults = await Promise.all(batchPromises)

      // Filter out null results and add to generatedPosts
      const successfulPosts = batchResults.filter((result) => result !== null) as GeneratedPost[]
      generatedPosts.push(...successfulPosts)
    }

    return generatedPosts
  } catch (error) {
    console.error(`[Generate Posts] Error generating posts: ${error}`)
    return [] as GeneratedPost[]
  }
}
