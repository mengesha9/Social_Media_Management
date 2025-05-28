import Together from "together-ai"
import { ExampleJson } from "../../routes/example_json"
import { TargetCharacterAttributes } from "../initial-creation/createInitialCharacterFileFromTweets"
import postPrompt from "./prompts/post-prompt"
export default async function refineCharacterFile(
  characterFile: TargetCharacterAttributes,
  exampleTweets: ExampleJson
) {
  // ok so, holy shit, we have to first generate some example posts with eliza. So we need eliza to do that. Jesus fucking christ.
}

const togetherKey = process.env.TOGETHER_API_KEY!

if (!togetherKey) {
  console.error("TOGETHER_API_KEY is not set")
  process.exit(1)
}

const together = new Together({
  apiKey: togetherKey,
})

const generateExamplePosts = async (
  name: string,
  twitterUsername: string,
  characterFile: TargetCharacterAttributes
) => {
  // create 10 prompts
  const prompts = []
  for (let i = 0; i < 10; i++) {
    prompts.push(
      postPrompt({
        name,
        twitterUsername,
        character: characterFile,
      })
    )
  }

  console.log(prompts[0])
}

const config = {
  model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
  max_tokens: 5000,
  temperature: 0.7,
  top_p: 0.9,
  frequency_penalty: 0.5,
}

const getPostsFromTogether = async (prompts: string[]) => {
  const togetherPromises = prompts.map(async (prompt) => {
    return together.chat.completions.create({
      ...config,
      messages: [{ role: "user", content: prompt }],
    })
  })

  const responses = await Promise.all(togetherPromises)
  return responses
}
