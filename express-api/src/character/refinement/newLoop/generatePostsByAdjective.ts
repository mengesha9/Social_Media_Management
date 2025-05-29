import Together from "together-ai"
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets"
import postPrompt from "../prompts/post-prompt"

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

const createTogetherPromise = async (prompt: string, adjective: string) => {
  const response = await together.chat.completions.create({
    ...config,
    messages: [{ role: "user", content: prompt }],
  })

  return {
    adjective,
    response,
  }
}

export const generatePostsByAdjective = async (
  name: string,
  twitterUsername: string,
  characterFile: TargetCharacterAttributes,
  adjectivesMap: Record<string, string[]>
) => {
  const prompts = []
  // we will generate 1 post for each example post in adjectivesMap
  for (const adjective in adjectivesMap) {
    for (let i = 0; i < adjectivesMap[adjective].length; i++) {
      prompts.push(
        postPrompt({
          name,
          twitterUsername,
          character: characterFile,
          adjective,
        })
      )
    }
  }
  const togetherPromises = prompts.map((prompt) => {
    return createTogetherPromise(prompt.prompt, prompt.adjective)
  })

  type Posts = Record<string, string[]>
  let posts: Posts = {}

  const responses = await Promise.all(togetherPromises)
  for (const response of responses) {
    if (
      response.response.choices[0].message &&
      response.response.choices[0].message.content
    ) {
      try {
        const parsedPost = parsePostResponse(
          response.response.choices[0].message.content
        )
        if (parsedPost && parsedPost.post) {
          if (!posts[response.adjective]) {
            posts[response.adjective] = []
          }
          posts[response.adjective].push(parsedPost.post)
        } else {
          console.error("No post in response", response)
        }
      } catch (error) {
        console.error("Error parsing post", error)
      }
    } else {
      console.error("No message in response", response)
    }
  }
  return posts
}

function parsePostResponse(xmlResponse: string): {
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
