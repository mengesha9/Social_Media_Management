import { charactersTable, InferSelectModel } from "@squib/db"
import Together from "together-ai"
import { parsePostResponse } from "./generateRandomPosts"
import z from "zod"
import zodToJsonSchema from "zod-to-json-schema"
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

const togetherConfig = {
  model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
  max_tokens: 5000,
  temperature: 0.8,
  top_p: 0.9,
  frequency_penalty: 0.5,
}

const randomUserPromptsSchema = z.string()
const jsonSchema = zodToJsonSchema(randomUserPromptsSchema, {
  target: "openAi",
})

const createRandomUserPrompts = (
  randomTopic: string,
  randomAdjective: string
) => {
  return `# Task: Create a post in the voice and style and perspective of a random twitter user about ${randomTopic} with the adjective ${randomAdjective}.

Remember, you are mimicking a twitter user. You should talk as someone who is posting about the topic and the adjective in a way that is accurate to an average twitter user.

Assume the user has knowledge of the topic and speak with the adjective as influence.`
}

const createReplyPrompt = (characterFile: CharacterFile, tweet: string) => {
  const randomTopic =
    characterFile.knowledge[
      Math.floor(Math.random() * characterFile.knowledge.length)
    ]
  const randomAdjective =
    characterFile.adjectives[
      Math.floor(Math.random() * characterFile.adjectives.length)
    ]
  const prompt = `# Task: Create a reply to a tweet in the voice and style and perspective of ${characterFile.name} @${characterFile.username}.

    Example task outputs:
    1. A reply to a tweet about the importance of AI in our lives
    <response>
      <thought>I am thinking about writing a reply to a tweet about the importance of AI in our lives</thought>
      <post>AI is changing the world and it is important to understand how it works</post>
      <imagePrompt>A futuristic cityscape with flying cars and people using AI to do things</imagePrompt>
    </response>
    
    2. A reply to a tweet about dogs
    <response>
      <thought>I like dogs, so I am going to reply to this and say how great they are.</thought>
      <post>Dogs are man's best friend and they are loyal and loving</post>
      <imagePrompt>A dog playing with a ball in a park</imagePrompt>
    </response>
    
    3. A reply about finding a new job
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
    
    # Reply directions for ${characterFile.name}:
    ${characterFile.style.post.join(", ")}, ${characterFile.style.all.join(", ")}, ${characterFile.style.chat.join(", ")}
    
    # Example posts for ${characterFile.name}:
    ${characterFile.postExamples.join("\n")}
    
    # About the character
    ${characterFile.system}
    
    # Example posts
    ${characterFile.postExamples.join("\n")}
    
    Write a reply to a tweet that is ${randomAdjective} about ${randomTopic} (without mentioning ${randomTopic} directly), from the perspective of ${characterFile.name}. Do not add commentary or acknowledge this request, just write the post.
    Your response should be 1, 2, or 3 sentences (choose the length at random).
    Your response should not contain any questions. Brief, concise statements only. The total character count MUST be less than 280. No emojis. Use \\n\\n (double spaces) between statements if there are multiple statements in your response.
    
    You are replying to the tweet: ${tweet}
    
    Your output should be formatted in XML like this:
    <response>
      <thought>Your thought here</thought>
      <post>Your reply text here</post>
      <imagePrompt>Optional image prompt here</imagePrompt>
    </response>
    
    The "post" field should be the reply you want to send. Do not including any thinking or internal reflection in the "post" field.
    The "imagePrompt" field is optional and should be a prompt for an image that is relevant to the reply. It should be a single sentence that captures the essence of the reply. ONLY USE THIS FIELD if it makes sense that the reply would benefit from an image.
    The "thought" field should be a short description of what the agent is thinking about before responding, inlcuding a brief justification for the response. Includate an explanation how the reply is relevant to the topic but unique and different than other replies.
    Your reponse should ONLY contain the XML block.`

  return {
    prompt,
    randomTopic,
    randomAdjective,
  }
}

export const generateRandomReplies = async (characterFile: CharacterFile) => {
  // first we are going to generate 10 random tweets. The only context these will have is a random topic and adjective.
  // they will abstractly be pretending to be a twitter user making a post about the topic.
  const randomTopic =
    characterFile.knowledge[
      Math.floor(Math.random() * characterFile.knowledge.length)
    ]
  const randomAdjective =
    characterFile.adjectives[
      Math.floor(Math.random() * characterFile.adjectives.length)
    ]

  const togetherPromises = Array.from({ length: 10 }, async () => {
    const prompt = createRandomUserPrompts(randomTopic, randomAdjective)

    const response = await together.chat.completions.create({
      ...togetherConfig,
      messages: [
        {
          role: "system",
          content:
            "Only answer in JSON. Only return the JSON array of posts, nothing else.",
        },
        { role: "user", content: prompt },
      ],
      response_format: {
        type: "json_object",
        schema: jsonSchema,
      },
    })
    return {
      response,
    }
  })
  const results = await Promise.all(togetherPromises)
  const parsedReplies = results.map((result) => {
    if (
      result.response.choices[0].message &&
      result.response.choices[0].message.content
    ) {
      const parsedResponse = JSON.parse(
        result.response.choices[0].message.content
      ) as string
      return parsedResponse
    } else {
      console.error("No message in response", result)
      return null
    }
  })
  const filteredReplies = parsedReplies.filter((reply) => reply !== null)
  const replies = await Promise.all(
    filteredReplies.map(async (reply) => {
      const { prompt, randomTopic, randomAdjective } = createReplyPrompt(
        characterFile,
        reply
      )
      const randomUUID = crypto.randomUUID()
      const response = await together.chat.completions.create({
        ...togetherConfig,
        messages: [{ role: "user", content: prompt }],
      })
      if (response.choices[0].message && response.choices[0].message.content) {
        const parsedResponse = parsePostResponse(
          response.choices[0].message.content
        )
        return {
          randomTopic,
          randomAdjective,
          initialPost: reply,
          generatedReply: parsedResponse?.post,
          thought: parsedResponse?.thought,
          randomUUID: randomUUID,
        }
      } else {
        console.error("No message in response", response)
        return null
      }
    })
  )
  return replies
}
