import { CharacterFile } from "./NEW_createCharacterFile"

type LLMProvider = "together" | "anthropic" | "openai"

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

type PostGenerationResult = {
  data: GeneratedPost[]
  error: string | null
}

async function callLLM(
  prompt: string,
  model: LLMProvider
): Promise<string | null> {
  try {
    let client: any
    let apiKey: string | undefined
    let response: any

    switch (model) {
      case "together":
        const Together = (await import("together-ai")).default
        apiKey = process.env.TOGETHER_API_KEY
        if (!apiKey) throw new Error("TOGETHER_API_KEY not set")
        client = new Together({ apiKey })

        response = await client.chat.completions.create({
          model: "meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 1000,
          temperature: 0.8,
        })
        return response.choices[0]?.message?.content?.trim()

      case "anthropic":
        const Anthropic = (await import("@anthropic-ai/sdk")).default
        apiKey = process.env.ANTHROPIC_API_KEY
        if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set")
        client = new Anthropic({ apiKey })

        response = await client.messages.create({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          temperature: 0.8,
          messages: [{ role: "user", content: prompt }],
        })
        return response.content[0]?.text?.trim()

      case "openai":
        const OpenAI = (await import("openai")).default
        apiKey = process.env.OPENAI_API_KEY
        if (!apiKey) throw new Error("OPENAI_API_KEY not set")
        client = new OpenAI({ apiKey })

        response = await client.chat.completions.create({
          model: "gpt-4o",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 1000,
          temperature: 0.8,
        })
        return response.choices[0]?.message?.content?.trim()

      default:
        throw new Error(`Unsupported model: ${model}`)
    }
  } catch (error) {
    console.error(`Error calling ${model}:`, error)
    return null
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
  username: string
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

Your response should be 1, 2, or 3 sentences (choose the length at random).
Your response should not contain any questions. Brief, concise statements only. The total character count MUST be less than 280. No emojis. Use \\n\\n (double spaces) between statements if there are multiple statements in your response.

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
  model: LLMProvider = "together",
  twitterName?: string,
  username?: string
): Promise<PostGenerationResult> {
  try {
    if (!characterFile) {
      return { data: [], error: "No character file provided" }
    }

    if (n <= 0) {
      return { data: [], error: "Number of posts must be greater than 0" }
    }

    // Use provided names or fallback to placeholder
    const name = twitterName || "User"
    const handle = username || "user"

    console.log(`Generating ${n} posts for ${name} using ${model}`)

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
            handle
          )

          // Call LLM
          const response = await callLLM(prompt, model)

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

          if (parsed.post.length > 280) {
            console.warn(
              `Post ${i + 1} exceeds 280 characters (${parsed.post.length}), but including anyway`
            )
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
        data: [],
        error: `Failed to generate any posts. Errors: ${errors.join("; ")}`,
      }
    }

    // Return successful posts, even if some failed
    const result: PostGenerationResult = {
      data: generatedPosts,
      error:
        errors.length > 0 ? `Some posts failed: ${errors.join("; ")}` : null,
    }

    return result
  } catch (error) {
    console.error("Error in generatePosts:", error)
    return {
      data: [],
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
