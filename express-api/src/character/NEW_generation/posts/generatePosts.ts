import { CharacterFile } from "../character-file/initial/createInitialCharacterFile"
import { LLMProvider } from "../character-gen-config"
import callLLMWithRetry from "../utils/callLLMWithRetry"

type GeneratedPost = {
  post: string
  thought: string
  imagePrompt?: string
  context: {
    selectedAdjective: string
    selectedTopic: string
    adjectiveExamples: string[]
  }
}

function getRandomElement<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)]
}

function getRandomElements<T>(array: T[], count: number): T[] {
  const shuffled = [...array].sort(() => 0.5 - Math.random())
  return shuffled.slice(0, Math.min(count, array.length))
}

function getAdjectiveExamples(
  characterFile: CharacterFile,
  selectedAdjective: string
): string[] {
  // Get 3-5 post examples that best demonstrate the selected adjective
  const exampleCount = Math.floor(Math.random() * 3) + 3 // 3-5 examples
  return getRandomElements(characterFile.postExamples, exampleCount)
}

function buildPrompt(
  characterFile: CharacterFile,
  selectedAdjective: string,
  selectedTopic: string,
  adjectiveExamples: string[],
  twitterName: string,
  username: string,
  minLength: number,
  maxLength: number
): string {
  return `# Task: Create a post in the voice and style and perspective of ${twitterName} @${username}.

Example task outputs:
1. A post about the importance of AI in our lives
<response>
  <thought>I am thinking about writing a post about the importance of AI in our lives</thought>
  <post>AI is changing the world and it is important to understand how it works</post>
  <imagePrompt>A futuristic cityscape with flying cars and people using AI to do things</imagePrompt>
</response>

2. A post about dogs
<response>
  <thought>I am thinking about writing a post about dogs</thought>
  <post>Dogs are man's best friend and they are loyal and loving</post>
  <imagePrompt>A dog playing with a ball in a park</imagePrompt>
</response>

3. A post about finding a new job
<response>
  <thought>Getting a job is hard, I bet there's a good tweet in that</thought>
  <post>Just keep going!</post>
  <imagePrompt>A person looking at a computer screen with a job search website</imagePrompt>
</response>

# About ${twitterName}
## ${twitterName}'s bio: ${characterFile.bio.join(", ")}
## ${twitterName}'s backstory and background: ${characterFile.lore.join(", ")}
## ${twitterName} could be described as: ${characterFile.adjectives.join(", ")}
## ${twitterName} knows about: ${characterFile.knowledge.join(", ")}

# Post directions for ${twitterName}:
${characterFile.style.post.join(", ")}, ${characterFile.style.all.join(", ")}

# Example posts that show ${twitterName} being ${selectedAdjective}:
${adjectiveExamples.map((example) => `- ${example}`).join("\n")}

# Topics ${twitterName} often discusses:
${characterFile.topics.join(", ")}

Write a post from the perspective of ${twitterName} that naturally embodies their ${selectedAdjective} nature while discussing something related to ${selectedTopic} or their interests. The post should feel authentic to how ${twitterName} would naturally express themselves.

Focus on:
- Writing in ${twitterName}'s authentic voice and style
- Naturally incorporating their ${selectedAdjective} personality trait
- Discussing ${selectedTopic} if it fits naturally, or pivoting to related interests
- Matching the tone and style of their example posts

Do not:
- Force the adjective or topic if it feels unnatural
- Mention the adjective or topic directly
- Add commentary or acknowledge this request

Your response should not contain any questions. Brief, concise statements only. The total character count MUST be between ${minLength} and ${maxLength} characters. No emojis. Use \\n\\n (double spaces) between statements if there are multiple statements in your response.

Your output should be formatted in XML like this:
<response>
  <thought>Your thought here</thought>
  <post>Your post text here</post>
  <imagePrompt>Optional image prompt here</imagePrompt>
</response>

The "post" field should be the post you want to send. Do not including any thinking or internal reflection in the "post" field.
The "imagePrompt" field is optional and should be a prompt for an image that is relevant to the post. It should be a single sentence that captures the essence of the post. ONLY USE THIS FIELD if it makes sense that the post would benefit from an image.
The "thought" field should be a short description of what the agent is thinking about before responding, including how they're embodying their ${selectedAdjective} trait in this post.
Your response should ONLY contain the XML block.`
}

function parseXMLResponse(
  xmlString: string
): { post: string; thought: string; imagePrompt?: string } | null {
  try {
    // Extract thought
    const thoughtMatch = xmlString.match(/<thought>(.*?)<\/thought>/s)
    const thought = thoughtMatch ? thoughtMatch[1].trim() : ""

    // Extract post
    const postMatch = xmlString.match(/<post>(.*?)<\/post>/s)
    const post = postMatch ? postMatch[1].trim() : ""

    // Extract imagePrompt (optional)
    const imagePromptMatch = xmlString.match(
      /<imagePrompt>(.*?)<\/imagePrompt>/s
    )
    const imagePrompt = imagePromptMatch
      ? imagePromptMatch[1].trim()
      : undefined

    if (!post || !thought) {
      console.error("Failed to extract post or thought from XML response")
      return null
    }

    return {
      post,
      thought,
      imagePrompt:
        imagePrompt && imagePrompt.length > 0 ? imagePrompt : undefined,
    }
  } catch (error) {
    console.error("Error parsing XML response:", error)
    return null
  }
}

export default async function generatePosts(
  characterFile: CharacterFile,
  n: number,
  model: LLMProvider = "anthropic",
  twitterName?: string,
  username?: string,
  typicalPostLength?: [number, number]
) {
  try {
    if (!characterFile) {
      return { data: null, error: "No character file provided" }
    }

    if (n <= 0) {
      return { data: null, error: "Number of posts must be greater than 0" }
    }

    // Use provided names or fallback to placeholder
    const name = twitterName || "User"
    const handle = username || "user"

    // Calculate character limits
    const minLength = typicalPostLength ? typicalPostLength[0] * 4 : 60
    const maxLength = typicalPostLength ? typicalPostLength[1] * 4 : 280

    console.log(
      `Generating ${n} posts for ${name} using ${model} (${minLength}-${maxLength} chars)`
    )

    const generatedPosts: GeneratedPost[] = []
    const errors: string[] = []

    for (let i = 0; i < n; i++) {
      let success = false
      let lastError = ""

      // Retry up to 3 times for each post
      for (let attempt = 1; attempt <= 3 && !success; attempt++) {
        try {
          // Randomly select elements for each post to ensure variety
          const selectedAdjective = getRandomElement(characterFile.adjectives)
          const selectedTopic = getRandomElement(characterFile.topics)
          const adjectiveExamples = getAdjectiveExamples(
            characterFile,
            selectedAdjective
          )

          console.log(
            `Post ${i + 1} (attempt ${attempt}): Using adjective "${selectedAdjective}" and topic "${selectedTopic}"`
          )

          // Build prompt with selected elements
          const prompt = buildPrompt(
            characterFile,
            selectedAdjective,
            selectedTopic,
            adjectiveExamples,
            name,
            handle,
            minLength,
            maxLength
          )

          // Call LLM
          const response = await callLLMWithRetry<string>(prompt, {
            maxTokens: 2000,
          })

          if (!response) {
            lastError = `No response from LLM on attempt ${attempt}`
            console.warn(`Post ${i + 1} attempt ${attempt}: ${lastError}`)
            continue
          }

          // Parse XML response
          const parsed = parseXMLResponse(response)

          if (!parsed) {
            lastError = `Failed to parse XML response on attempt ${attempt}`
            console.warn(`Post ${i + 1} attempt ${attempt}: ${lastError}`)
            console.error(`Raw response was:`, response)
            continue
          }

          // Check character limits
          if (
            parsed.post.length < minLength ||
            parsed.post.length > maxLength
          ) {
            lastError = `Post length ${parsed.post.length} outside bounds (${minLength}-${maxLength})`
            console.warn(`Post ${i + 1} attempt ${attempt}: ${lastError}`)
            continue
          }

          generatedPosts.push({
            post: parsed.post,
            thought: parsed.thought,
            imagePrompt: parsed.imagePrompt,
            context: {
              selectedAdjective,
              selectedTopic,
              adjectiveExamples,
            },
          })

          console.log(
            `Successfully generated post ${i + 1} on attempt ${attempt}`
          )
          success = true

          // Small delay to avoid rate limiting
          if (i < n - 1) {
            await new Promise((resolve) => setTimeout(resolve, 500))
          }
        } catch (error) {
          lastError = `Error on attempt ${attempt}: ${error instanceof Error ? error.message : "Unknown error"}`
          console.error(`Post ${i + 1} attempt ${attempt}: ${lastError}`)

          // Small delay before retry
          if (attempt < 3) {
            await new Promise((resolve) => setTimeout(resolve, 1000))
          }
        }
      }

      // If all attempts failed, log the error
      if (!success) {
        const errorMsg = `Failed to generate post ${i + 1} after 3 attempts. Last error: ${lastError}`
        console.error(errorMsg)
        errors.push(errorMsg)
      }
    }

    console.log(
      `Post generation completed: ${generatedPosts.length}/${n} successful`
    )

    if (generatedPosts.length === 0) {
      return {
        data: null,
        error: `Failed to generate any posts. Errors: ${errors.join("; ")}`,
      }
    }

    return {
      data: generatedPosts as GeneratedPost[],
      error:
        errors.length > 0 ? `Some posts failed: ${errors.join("; ")}` : null,
    }
  } catch (error) {
    console.error("Error in generatePosts:", error)
    return {
      data: null,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
