import { CharacterFile } from "../../data/CONFIG-character-build"

type LLMProvider = "together" | "anthropic" | "openai"

type GeneratedReply = {
  originalPost: string
  reply: string
  thought: string
  context: {
    selectedTopic: string
    selectedAdjective: string
    adjectiveExamples: string[]
  }
}

type ReplyGenerationResult = {
  data: GeneratedReply[]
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
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 1000,
          temperature: 0.8,
        });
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

function buildRandomUserPostPrompt(topic: string): string {
  return `Generate a Twitter post from a regular Twitter user about ${topic}. 

This should be from an average person posting about this topic in a way that invites discussion. The post should:
- Sound natural and conversational but not overly casual
- Be about ${topic} in a way that encourages thoughtful responses
- Be under 280 characters
- Be neither too formal nor too casual - aim for balanced tone
- Use proper capitalization and avoid excessive informal shortcuts
- Be the kind of post that would get quality replies

Examples of the balanced style:
- "Has anyone else noticed how ${topic} has evolved lately? Curious about different perspectives on this"
- "Thoughts on ${topic}? I've been reading about it but would love to hear real experiences"
- "Quick question about ${topic} - seeing mixed opinions online. What's the consensus from people actually using it?"

Generate ONE post about ${topic}. Return only the post text, nothing else.`
}

function buildCharacterReplyPrompt(
  characterFile: CharacterFile,
  originalPost: string,
  selectedAdjective: string,
  selectedTopic: string,
  adjectiveExamples: string[],
  twitterName: string,
  username: string
): string {
  return `# Task: Create a reply as ${twitterName} @${username} responding to this Twitter post.

Original Post to Reply To:
"${originalPost}"

# About ${twitterName}
## ${twitterName}'s bio: ${characterFile.bio.join(", ")}
## ${twitterName}'s backstory and background: ${characterFile.lore.join(", ")}
## ${twitterName} could be described as: ${characterFile.adjectives.join(", ")}
## ${twitterName} knows about: ${characterFile.knowledge.join(", ")}

# Reply style directions for ${twitterName}:
${characterFile.style.chat.join(", ")}, ${characterFile.style.all.join(", ")}

# Example posts that show ${twitterName} being ${selectedAdjective}:
${adjectiveExamples.map((example) => `- ${example}`).join("\n")}

# Topics ${twitterName} often discusses:
${characterFile.topics.join(", ")}

# Important Style Guidelines:
- Always capitalize the first letter of sentences
- Avoid profanity or strong language
- Maintain professional tone while being conversational
- Use proper punctuation and formatting
- Balance confidence with professionalism

Write a reply from ${twitterName} that:
- Responds naturally to the original post
- Stays true to ${twitterName}'s personality and ${selectedAdjective} nature
- Uses ${twitterName}'s authentic voice and communication style
- Is helpful, engaging, or adds value to the conversation
- Maintains a professional yet conversational tone (avoid overly casual language)
- Is under 280 characters
- Uses proper capitalization and punctuation
- Does not mention being an AI or assistant

Your response should be brief and appropriate to the original post, like a professional but friendly Twitter reply. 

Your output should be formatted in XML like this:
<response>
  <thought>Your thought about how to respond in character</thought>
  <reply>Your reply text here</reply>
</response>

The "reply" field should be the actual reply text.
The "thought" field should describe how ${twitterName} is thinking about this reply and embodying their ${selectedAdjective} trait.
Your response should ONLY contain the XML block.`
}

function parseXMLResponse(
  xmlString: string
): { reply: string; thought: string } | null {
  try {
    // Extract thought
    const thoughtMatch = xmlString.match(/<thought>(.*?)<\/thought>/s)
    const thought = thoughtMatch ? thoughtMatch[1].trim() : ""

    // Extract reply
    const replyMatch = xmlString.match(/<reply>(.*?)<\/reply>/s)
    const reply = replyMatch ? replyMatch[1].trim() : ""

    if (!reply || !thought) {
      console.error("Failed to extract reply or thought from XML response")
      return null
    }

    return {
      reply,
      thought,
    }
  } catch (error) {
    console.error("Error parsing XML response:", error)
    return null
  }
}

async function generateRandomUserPost(
  topic: string,
  model: LLMProvider
): Promise<string | null> {
  try {
    const prompt = buildRandomUserPostPrompt(topic)
    const response = await callLLM(prompt, model)

    if (!response) {
      console.error("Failed to generate random user post")
      return null
    }

    // Clean up the response to extract just the post text
    const cleanedPost = response
      .replace(/^["']|["']$/g, "") // Remove quotes
      .replace(/^Post:\s*/i, "") // Remove "Post:" prefix
      .trim()

    return cleanedPost
  } catch (error) {
    console.error("Error generating random user post:", error)
    return null
  }
}

export default async function generateReplies(
  characterFile: CharacterFile,
  n: number,
  model: LLMProvider = "together",
  twitterName?: string,
  username?: string
): Promise<ReplyGenerationResult> {
  try {
    if (!characterFile) {
      return { data: [], error: "No character file provided" }
    }

    if (n <= 0) {
      return { data: [], error: "Number of replies must be greater than 0" }
    }

    // Use provided names or fallback to placeholder
    const name = twitterName || "User"
    const handle = username || "user"

    console.log(`Generating ${n} replies for ${name} using ${model}`)

    const generatedReplies: GeneratedReply[] = []
    const errors: string[] = []

    for (let i = 0; i < n; i++) {
      let success = false
      let lastError = ""

      // Retry up to 3 times for each reply
      for (let attempt = 1; attempt <= 3 && !success; attempt++) {
        try {
          // Randomly select elements for each reply to ensure variety
          const selectedTopic = getRandomElement(characterFile.topics)
          const selectedAdjective = getRandomElement(characterFile.adjectives)
          const adjectiveExamples = getAdjectiveExamples(
            characterFile,
            selectedAdjective
          )

          console.log(
            `Reply ${i + 1} (attempt ${attempt}): Generating around topic "${selectedTopic}" with adjective "${selectedAdjective}"`
          )

          // Step 1: Generate a random user post about the selected topic
          const randomUserPost = await generateRandomUserPost(
            selectedTopic,
            model
          )

          if (!randomUserPost) {
            lastError = `Failed to generate random user post on attempt ${attempt}`
            console.warn(`Reply ${i + 1} attempt ${attempt}: ${lastError}`)
            continue
          }

          console.log(`Generated random user post: "${randomUserPost}"`)

          // Small delay between calls
          await new Promise((resolve) => setTimeout(resolve, 300))

          // Step 2: Generate character reply to the random user post
          const replyPrompt = buildCharacterReplyPrompt(
            characterFile,
            randomUserPost,
            selectedAdjective,
            selectedTopic,
            adjectiveExamples,
            name,
            handle
          )

          const replyResponse = await callLLM(replyPrompt, model)

          if (!replyResponse) {
            lastError = `No response from LLM on attempt ${attempt}`
            console.warn(`Reply ${i + 1} attempt ${attempt}: ${lastError}`)
            continue
          }

          // Parse XML response
          const parsed = parseXMLResponse(replyResponse)

          if (!parsed) {
            lastError = `Failed to parse XML response on attempt ${attempt}`
            console.warn(`Reply ${i + 1} attempt ${attempt}: ${lastError}`)
            console.error(`Raw response was:`, replyResponse)
            continue
          }

          if (parsed.reply.length > 280) {
            console.warn(
              `Reply ${i + 1} exceeds 280 characters (${parsed.reply.length}), but including anyway`
            )
          }

          generatedReplies.push({
            originalPost: randomUserPost,
            reply: parsed.reply,
            thought: parsed.thought,
            context: {
              selectedTopic,
              selectedAdjective,
              adjectiveExamples,
            },
          })

          console.log(
            `Successfully generated reply ${i + 1} on attempt ${attempt}`
          )
          success = true

          // Delay to avoid rate limiting
          if (i < n - 1) {
            await new Promise((resolve) => setTimeout(resolve, 500))
          }
        } catch (error) {
          lastError = `Error on attempt ${attempt}: ${error instanceof Error ? error.message : "Unknown error"}`
          console.error(`Reply ${i + 1} attempt ${attempt}: ${lastError}`)

          // Small delay before retry
          if (attempt < 3) {
            await new Promise((resolve) => setTimeout(resolve, 1000))
          }
        }
      }

      // If all attempts failed, log the error
      if (!success) {
        const errorMsg = `Failed to generate reply ${i + 1} after 3 attempts. Last error: ${lastError}`
        console.error(errorMsg)
        errors.push(errorMsg)
      }
    }

    console.log(
      `Reply generation completed: ${generatedReplies.length}/${n} successful`
    )

    if (generatedReplies.length === 0) {
      return {
        data: [],
        error: `Failed to generate any replies. Errors: ${errors.join("; ")}`,
      }
    }

    // Return successful replies, even if some failed
    const result: ReplyGenerationResult = {
      data: generatedReplies,
      error:
        errors.length > 0 ? `Some replies failed: ${errors.join("; ")}` : null,
    }

    return result
  } catch (error) {
    console.error("Error in generateReplies:", error)
    return {
      data: [],
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
