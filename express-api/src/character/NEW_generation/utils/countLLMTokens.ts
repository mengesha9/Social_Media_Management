import { ZodSchema } from "zod"
import CHARACTER_GEN_CONFIG from "../character-gen-config"
import getModelApi from "./getModelApi"
import { zodSchemaToString } from "./callLLMWithRetry"

export default async function countLLMTokens<T>(
  prompt: string,
  data: {
    maxTokens?: number
    systemPrompt?: string
    zodSchema?: ZodSchema<T>
  } = {
    maxTokens: 2000,
  }
) {
  if (data.zodSchema && !data.systemPrompt) {
    console.log("no system prompt, using zod schema to stringify")
    data.systemPrompt = `ONLY RESPOND WITH A VALID JSON OBJECT. Do not include any other text, formatting, or explanation. Format: ${zodSchemaToString(data.zodSchema)}`
  }
  if (CHARACTER_GEN_CONFIG.llmProvider === "anthropic") {
    const { data: client, error: clientError } = await getModelApi(
      CHARACTER_GEN_CONFIG.llmProvider
    )
    if (clientError || !client) {
      console.error(
        `Error getting model api when counting tokens for ${CHARACTER_GEN_CONFIG.llmProvider}:`,
        clientError
      )
      return 0
    }
    const tokenCount = await client.messages.countTokens({
      model: "claude-sonnet-4-20250514",
      max_tokens: data.maxTokens,
      system: data.systemPrompt,
      messages: [{ role: "user", content: prompt }],
    })
    return tokenCount.input_tokens
  } else {
    return 0
  }
}
