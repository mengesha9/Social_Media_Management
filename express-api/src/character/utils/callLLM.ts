import { LLMProvider } from "../../data/CONFIG-character-build"
import getModelApi from "./getModelApi"
import logger from "@squib/logger"

export default async function callLLM(
  prompt: string,
  model: LLMProvider,
  maxTokens: number = 2000
) {
  try {
    const { data: client, error: clientError } = await getModelApi(model)
    if (clientError || !client) {
      logger.error(`Error getting model api for ${model}:`, clientError)
      return null
    }
    let response: any

    switch (model) {
      case "together":
        response = await client.chat.completions.create({
          model: "meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo",
          messages: [{ role: "user", content: prompt }],
          max_tokens: maxTokens,
          temperature: 0.7,
        })
        return response.choices[0]?.message?.content?.trim()

      case "anthropic":
        response = await client.messages.create({
          model: "claude-sonnet-4-20250514",
          max_tokens: maxTokens,
          temperature: 0.7,
          messages: [{ role: "user", content: prompt }],
        })
        return response.content[0]?.text?.trim()

      case "openai":
        response = await client.chat.completions.create({
          model: "gpt-4o",
          messages: [{ role: "user", content: prompt }],
          max_tokens: maxTokens,
          temperature: 0.7,
        })
        return response.choices[0]?.message?.content?.trim()
    }
  } catch (error) {
    logger.error(`Error calling ${model}:`, error)
    return null
  }
}
