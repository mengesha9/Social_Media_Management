import { charactersTable, InferSelectModel } from "@squib/db"
import Together from "together-ai"
import { parsePostResponse } from "./generateRandomPosts"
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

const createRandomUserPrompts = (randomAdjective: string) => {
  return `# Task: Create a post in the voice and style and perspective of a random twitter user. Use the adjective ${randomAdjective} to determine the users mood/perspective. The user can be posting about anything.

Remember, you are mimicking a twitter user. You should talk as someone who is posting about the topic and the adjective in a way that is accurate to an average twitter user.

Assume the user has knowledge of the topic and speak with the adjective as influence.`
}

const createReplyPrompt = (characterFile: CharacterFile, tweet: string) => {
  const randomAdjective =
    characterFile.adjectives[
      Math.floor(Math.random() * characterFile.adjectives.length)
    ]
  // choose 2 from style.all randomly
  const randomStyles = characterFile.style.all
    .sort(() => Math.random() - 0.5)
    .slice(0, 2)
  // choose 2 from style.post randomly
  const randomPostStyles = characterFile.style.post
    .sort(() => Math.random() - 0.5)
    .slice(0, 2)
  // choose 2 from style.chat randomly
  const randomChatStyles = characterFile.style.chat
    .sort(() => Math.random() - 0.5)
    .slice(0, 2)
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
    ${randomPostStyles.join(", ")}, ${randomStyles.join(", ")}, ${randomChatStyles.join(", ")}
    
    # Example posts for ${characterFile.name}:
    ${characterFile.postExamples.join("\n")}
    
    # About the character
    ${characterFile.system}
    
    # Example posts
    ${characterFile.postExamples.join("\n")}
    
    Write a reply to a tweet that is ${randomAdjective} about the tweet from the perspective of ${characterFile.name}. Do not add commentary or acknowledge this request, just write the post.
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
    adjective: randomAdjective,
    style: {
      post: randomPostStyles,
      all: randomStyles,
      chat: randomChatStyles,
    },
  }
}

export const generateRandomReplies = async (characterFile: CharacterFile) => {
  // randomly choose 5 topics (same as generateRandomPosts)
  const randomTopics = characterFile.topics
    .sort(() => Math.random() - 0.5)
    .slice(0, 5)

  const togetherPromises = randomTopics.map(async (topic) => {
    // we will generate 6 replies for each topic, similar to generateRandomPosts
    const replies = await Promise.all(
      Array.from({ length: 6 }, async (_, i) => {
        // First generate a random user tweet about this topic

        const randomAdjective =
          characterFile.adjectives[
            Math.floor(Math.random() * characterFile.adjectives.length)
          ]
        const userTweetPrompt = createRandomUserPrompts(randomAdjective)

        // bc the random uuid seems to be based on cpu clock
        await new Promise((resolve) => setTimeout(resolve, i * 10))

        // Generate the random user tweet to reply to
        const userTweetResponse = await together.chat.completions.create({
          ...togetherConfig,
          messages: [
            {
              role: "system",
              content:
                "You are generating a single tweet from a random Twitter user. Return only the tweet text, nothing else. Do not include any explanantion or special formatting. Do not include any special characters or newlines or formatting of any kind.",
            },
            { role: "user", content: userTweetPrompt },
          ],
        })

        if (!userTweetResponse.choices[0].message?.content) {
          console.error("No message in user tweet response", userTweetResponse)
          return null
        }

        const userTweet = userTweetResponse.choices[0].message.content

        // Now generate the reply to this tweet
        const { prompt, adjective, style } = createReplyPrompt(
          characterFile,
          userTweet
        )
        const randomUUID = crypto.randomUUID()

        const replyResponse = await together.chat.completions.create({
          ...togetherConfig,
          messages: [{ role: "user", content: prompt }],
        })

        if (replyResponse.choices[0].message?.content) {
          const parsedResponse = parsePostResponse(
            replyResponse.choices[0].message.content
          )
          return {
            topic: topic,
            adjective: adjective,
            style: style,
            replyingTo: userTweet,
            post: parsedResponse?.post,
            thought: parsedResponse?.thought,
            id: randomUUID,
          }
        } else {
          console.error("No message in reply response", replyResponse)
          return null
        }
      })
    )
    return replies
  })

  const results = await Promise.all(togetherPromises)

  let returnedReplies: {
    [key: string]: {
      adjective: string
      topic: string
      replyingTo: string
      style: {
        post: string[]
        all: string[]
        chat: string[]
      }
      post: string | undefined
      thought: string | undefined
      id: string
      approved: boolean | null
      feedback: string | null
    }[]
  } = {}

  results.forEach((result) => {
    result.forEach((reply) => {
      if (reply) {
        if (!returnedReplies[reply.topic]) {
          returnedReplies[reply.topic] = []
        }
        returnedReplies[reply.topic].push({
          topic: reply.topic,
          adjective: reply.adjective,
          replyingTo: reply.replyingTo,
          style: reply.style,
          post: reply.post,
          thought: reply.thought,
          id: reply.id,
          approved: null,
          feedback: null,
        })
      }
    })
  })

  return returnedReplies
}
