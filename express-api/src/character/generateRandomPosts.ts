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
  temperature: 1,
  top_p: 1,
  frequency_penalty: 0.7,
}

export const generateRandomPosts = async (characterFile: CharacterFile) => {
  // randomly choose 5 topics
  const randomTopics = characterFile.topics
    .sort(() => Math.random() - 0.5)
    .slice(0, 5)

  const togetherPromises = randomTopics.map(async (topic) => {
    // we will generate 8 posts for each topic, and then we will assign the 6 posts to a key in the returnedPosts object
    // the key will be the topic. Make sure that this can all be done in a Promise.all
    const posts = await Promise.all(
      Array.from({ length: 6 }, async (_, i) => {
        // for now we will randomly choose a topic

        const randomTopic =
          characterFile.topics[
            Math.floor(Math.random() * characterFile.topics.length)
          ]

        const { prompt, adjective, style } = createPostPromptWithTopic(
          characterFile,
          // topic
          randomTopic
        )
        // bc the random uuid seems to be based on cpu clock
        await new Promise((resolve) => setTimeout(resolve, i * 10))
        const randomUUID = crypto.randomUUID()
        const response = await together.chat.completions.create({
          ...config,
          messages: [{ role: "user", content: prompt }],
        })
        if (
          response.choices[0].message &&
          response.choices[0].message.content
        ) {
          const xmlResponse = response.choices[0].message.content
          const parsedResponse = parsePostResponse(xmlResponse)
          return {
            adjective: adjective,
            topic: topic,
            style: style,
            post: parsedResponse?.post,
            thought: parsedResponse?.thought,
            id: randomUUID,
          }
        } else {
          console.error("[ERROR] No message in response", response)
          return null
        }
      })
    )
    return posts
  })

  const results = await Promise.all(togetherPromises)

  let returnedPosts: {
    [key: string]: {
      adjective: string
      topic: string
      style: {
        post: string[]
        all: string[]
      }
      post: string | undefined
      thought: string | undefined
      id: string
      approved: boolean | null
      feedback: string | null
    }[]
  } = {}

  results.forEach((result) => {
    result.forEach((post) => {
      if (post) {
        if (!returnedPosts[post.topic]) {
          returnedPosts[post.topic] = []
        }
        returnedPosts[post.topic].push({
          adjective: post.adjective,
          topic: post.topic,
          style: post.style,
          post: post.post,
          thought: post.thought,
          id: post.id,
          approved: null,
          feedback: null,
        })
      }
    })
  })

  return returnedPosts
}

const createPostPromptWithTopic = (
  characterFile: CharacterFile,
  topic: string
) => {
  const randomAdjective =
    characterFile.adjectives[
      Math.floor(Math.random() * characterFile.adjectives.length)
    ]
  // choose 2 from style.all randomly
  const randomStyles = characterFile.style.all
    .sort(() => Math.random() - 0.5)
    .slice(0, 5)
  // choose 2 from style.post randomly
  const randomPostStyles = characterFile.style.post
    .sort(() => Math.random() - 0.5)
    .slice(0, 5)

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
    ${randomPostStyles.join(", ")}, ${randomStyles.join(", ")}
    
    # Example posts for ${characterFile.name}:
    ${characterFile.postExamples.join("\n")}
    
    # About the character
    ${characterFile.system}
    
    # Example posts
    ${characterFile.postExamples.join("\n")}
    
    Write a post that is ${randomAdjective} about ${topic} (without mentioning ${topic} directly), from the perspective of ${characterFile.name}. Do not add commentary or acknowledge this request, just write the post.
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
    adjective: randomAdjective,
    style: {
      post: randomPostStyles,
      all: randomStyles,
    },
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
