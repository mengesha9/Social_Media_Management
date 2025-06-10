import { charactersTable, InferSelectModel } from "@squib/db"
import Together from "together-ai"
import crypto from "crypto"

type CharacterFile = InferSelectModel<typeof charactersTable>

const togetherKey = process.env.TOGETHER_API_KEY!

if (!togetherKey) {
  console.error("TOGETHER_API_KEY is not set")
  process.exit(1)
}

const together = new Together({
  apiKey: togetherKey,
})

const config = {
  model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
  max_tokens: 5000,
  temperature: 0.8,
  top_p: 0.9,
  frequency_penalty: 0.5,
}

export const generateRandomPosts = async (characterFile: CharacterFile) => {
  const togetherPromises = Array.from({ length: 10 }, async () => {
    const { prompt, randomAdjective, randomTopic } = createPrompt(characterFile)
    const randomUUID = crypto.randomUUID()
    const response = await together.chat.completions.create({
      ...config,
      messages: [{ role: "user", content: prompt }],
    })
    return {
      randomAdjective,
      randomTopic,
      randomUUID,
      response,
    }
  })
  const results = await Promise.all(togetherPromises)
  const parsedPosts = results.map((result) => {
    if (
      result.response.choices[0].message &&
      result.response.choices[0].message.content
    ) {
      const xmlResponse = result.response.choices[0].message.content
      const parsedResponse = parsePostResponse(xmlResponse)
      return {
        randomAdjective: result.randomAdjective,
        randomTopic: result.randomTopic,
        post: parsedResponse?.post,
        thought: parsedResponse?.thought,
        randomUUID: result.randomUUID,
      }
    } else {
      console.error("No message in response", result)
      return null
    }
  })
  return parsedPosts.filter((post) => post !== null)
}

const createPrompt = (characterFile: CharacterFile) => {
  const randomAdjective =
    characterFile.adjectives[
      Math.floor(Math.random() * characterFile.adjectives.length)
    ]
  const randomTopic =
    characterFile.knowledge[
      Math.floor(Math.random() * characterFile.knowledge.length)
    ]
  const prompt = `# Task: Create a post in the voice and style and perspective of ${characterFile.name} @${characterFile.username}.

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
    
    # About ${characterFile.name}
    ## ${characterFile.name}'s bio: ${characterFile.bio.join(", ")}
    ## ${characterFile.name}'s backstory and background: ${characterFile.lore.join(", ")}
    ## ${characterFile.name} could be described as: ${characterFile.adjectives.join(", ")}
    ## ${characterFile.name} knows about: ${characterFile.knowledge.join(", ")}
    
    # Post directions for ${characterFile.name}:
    ${characterFile.style.post.join(", ")}, ${characterFile.style.all.join(", ")}
    
    # Example posts for ${characterFile.name}:
    ${characterFile.postExamples.join("\n")}
    
    # About the character
    ${characterFile.system}
    
    # Example posts
    ${characterFile.postExamples.join("\n")}
    
    Write a post that is ${randomAdjective} about ${randomTopic} (without mentioning ${randomTopic} directly), from the perspective of ${characterFile.name}. Do not add commentary or acknowledge this request, just write the post.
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
    The "thought" field should be a short description of what the agent is thinking about before responding, inlcuding a brief justification for the response. Includate an explanation how the post is relevant to the topic but unique and different than other posts.
    Your reponse should ONLY contain the XML block.`
  return {
    prompt,
    randomAdjective,
    randomTopic,
  }
}

export function parsePostResponse(xmlResponse: string): {
  thought?: string
  post?: string
  imagePrompt?: string
} | null {
  if (!xmlResponse) return null

  // Find the main XML block (e.g., <response>...</response>)
  const xmlBlockMatch = xmlResponse.match(/<(\w+)>([\s\S]*?)<\/\1>/)
  if (!xmlBlockMatch) {
    console.warn("Could not find XML block in response")
    return null
  }

  const xmlContent = xmlBlockMatch[2]
  const result: { [key: string]: any } = {}

  // Regex to find <key>value</key> patterns
  const tagPattern = /<([\w-]+)>([\s\S]*?)<\/([\w-]+)>/g
  let match

  while ((match = tagPattern.exec(xmlContent)) !== null) {
    // Ensure opening and closing tags match
    if (match[1] === match[3]) {
      const key = match[1]
      const value = match[2]
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .trim()

      result[key] = value
    }
  }

  return Object.keys(result).length > 0 ? result : null
}
