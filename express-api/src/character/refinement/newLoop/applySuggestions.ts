import Together from "together-ai"
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets"
import { RefinementSuggestion } from "./createSuggestions"
import z from "zod"
import zodToJsonSchema from "zod-to-json-schema"

const togetherKey = process.env.TOGETHER_API_KEY!

if (!togetherKey) {
  console.error("TOGETHER_API_KEY is not set")
  process.exit(1)
}

const together = new Together({
  apiKey: togetherKey,
})

const responseSchema = z.object({
  system: z.string(),
  bio: z.array(z.string()),
  lore: z.array(z.string()),
  postExamples: z.array(z.string()),
  adjectives: z.array(z.string()),
  knowledge: z.array(z.string()),
  topics: z.array(z.string()),
  messageExamples: z.array(
    z.array(
      z.object({
        name: z.string(),
        content: z.object({
          text: z.string(),
        }),
      })
    )
  ),
  style: z.object({
    all: z.array(z.string()),
    chat: z.array(z.string()),
    post: z.array(z.string()),
  }),
})

const jsonSchema = zodToJsonSchema(responseSchema, { target: "openAi" })

export default async function applySuggestions(
  characterFile: TargetCharacterAttributes,
  suggestions: RefinementSuggestion[],
  generatedTweets: string[],
  realTweets: string[]
) {
  if (suggestions.length === 0) {
    console.error("No suggestions were given")
    return { ...characterFile }
  }

  const sortedSuggestions = [...suggestions].sort((a, b) => {
    const priorityValue = { high: 3, medium: 2, low: 1 }
    return priorityValue[b.priority] - priorityValue[a.priority]
  })

  const trimmedRealTweets = realTweets.slice(0, 10)
  const trimmedGeneratedTweets = generatedTweets.slice(0, 10)

  const prompt = `
  I have a character file for generating Twitter posts, and a set of suggestions to improve it.
  Please apply these suggestions to create an improved character file. This character file is used to generate tweets mimicking a specific twitter account.
  These suggestions were created based on cosine similarity between real tweets and generated tweets. The suggestions are curated to make the character file more similar to real user.

  CURRENT CHARACTER FILE:
  ${JSON.stringify(characterFile, null, 2)}

  CURRENT TWEETS GENERATED (${trimmedGeneratedTweets.length}):
  ${trimmedGeneratedTweets.map((tweet) => `- ${tweet}`).join("\n")}

  CURRENT TWEETS GENERATED (${trimmedRealTweets.length}):
  ${trimmedRealTweets.map((tweet) => `- ${tweet}`).join("\n")}
  
  SUGGESTIONS TO APPLY (in priority order):
  ${sortedSuggestions
    .map(
      (s, i) => `
  ${i + 1}. Field: ${s.field}
     Suggested change: ${s.suggestedChange}
     Reasoning: ${s.reasoning}
     Priority: ${s.priority}
  `
    )
    .join("\n")}
  
  TASK:
  Apply these suggestions to create an improved character file. For each suggestion:
  1. Understand what needs to be changed in the specified field
  2. Make the change while preserving the structure and other important aspects
  3. Ensure the changes are coherent and don't conflict with other parts`

  const response = await together.chat.completions.create({
    model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
    messages: [
      {
        role: "system",
        content:
          "You are a specialized AI assistant that modifies character files based on specific suggestions. Only answer in JSON. Only return the JSON object, nothing else.",
      },
      { role: "user", content: prompt },
    ],
    response_format: { type: "json_object", schema: jsonSchema },
    temperature: 0.2,
    max_tokens: 10000,
  })

  if (response.choices[0].message?.content) {
    return JSON.parse(
      response.choices[0].message.content
    ) as TargetCharacterAttributes
  } else {
    console.error("No response from LLM")
    return characterFile
  }
}
