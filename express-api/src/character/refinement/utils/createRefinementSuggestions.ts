import Together from "together-ai"
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets"
import { SimilarityResult } from "./getTweetSimilarity"
import z from "zod"
import zodToJsonSchema from "zod-to-json-schema"

const togetherKey = process.env.TOGETHER_API_KEY

if (!togetherKey) {
  console.error("TOGETHER_API_KEY is not set")
  process.exit(1)
}
const together = new Together({
  apiKey: togetherKey,
})

export type RefinementSuggestion = {
  field: keyof TargetCharacterAttributes
  currentValue: any
  suggestedChange: string
  reasoning: string
  priority: "high" | "medium" | "low"
}

const refinementSuggestionSchema = z.array(
  z.object({
    field: z.string(),
    currentValue: z.any(),
    suggestedChange: z.string(),
    reasoning: z.string(),
    priority: z.enum(["high", "medium", "low"]),
  })
)

const jsonSchema = zodToJsonSchema(refinementSuggestionSchema, {
  target: "openAi",
})

export default async function createRefinementSuggestions(
  characterFile: TargetCharacterAttributes,
  similarityResult: SimilarityResult,
  realTweets: string[],
  generatedTweets: string[]
) {
  const prompt = `
  You are a specialized AI assistant tasked with improving the authenticity of generated Twitter content.
  
  I'm providing you with:
  1. A character file that defines how to generate tweets
  2. Similarity analysis between real tweets and tweets generated using this character file
  3. Sample real tweets and generated tweets
  
  CHARACTER FILE:
  ${JSON.stringify(characterFile, null, 2)}
  
  SIMILARITY ANALYSIS:
  - Overall similarity score: ${similarityResult.overallScore.toFixed(3)}
  - Cosine similarity: ${similarityResult.detailedScores.cosineSimilarity.toFixed(3)}
  - Length similarity: ${similarityResult.detailedScores.lengthSimilarity.toFixed(3)}
  - Style similarity: ${similarityResult.detailedScores.styleSimilarity.toFixed(3)}
  
  DISCREPANCIES:
  ${similarityResult.analyses.discrepancies
    .map(
      (d) =>
        `- ${d.aspect}: Real=${d.realValue}, Generated=${d.generatedValue}, Significance=${d.significance}`
    )
    .join("\n")}
  
  SAMPLE REAL TWEETS (${generatedTweets.length}):
  ${realTweets
    .slice(0, generatedTweets.length)
    .map((tweet, i) => `${i + 1}. ${tweet}`)
    .join("\n")}
  
  SAMPLE GENERATED TWEETS (${generatedTweets.length}):
  ${generatedTweets.map((tweet, i) => `${i + 1}. ${tweet}`).join("\n")}
  
  TASK:
  Analyze the differences between real and generated tweets, then provide specific suggestions to modify the character file to make generated tweets more similar to real ones.
  
  For each suggestion:
  1. Specify which field in the character file should be modified
  2. Explain the current issue
  3. Provide the exact suggested change
  4. Explain your reasoning
  5. Assign priority (high/medium/low)
  
  Focus on the most impactful changes first. Be precise and provide concrete examples where possible.`

  try {
    const response = await together.chat.completions.create({
      model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
      messages: [
        {
          role: "system",
          content:
            "You are a specialized AI assistant that analyzes tweet patterns and suggests improvements to character files. You are given a character file, a similarity analysis, and sample real and generated tweets. You are tasked with providing specific suggestions to modify the character file to make generated tweets more similar to real ones. Only answer in JSON. Only return the JSON array of suggestions, nothing else.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object", schema: jsonSchema },
      temperature: 0.3,
      max_tokens: 10000,
    })

    try {
      if (response.choices[0].message?.content) {
        return JSON.parse(
          response.choices[0].message.content
        ) as RefinementSuggestion[]
      } else {
        console.error("No response from LLM")
        return { code: 0, response }
      }
    } catch (error) {
      console.error("Error parsing LLM response as JSON:", error)
      return { code: 0, response }
    }
  } catch (error) {
    console.error(
      "Error generating suggestions from LLM, so were using fallback suggestions:",
      error
    )
    return { code: 0, response: [] }
  }
}
