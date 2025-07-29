import { LLMProvider } from "../../data/CONFIG-character-build"
import callLLM from "@squib/llm"
import logger from "@squib/logger"

export default async function callLLMWrapper(
  prompt: string,
  model: LLMProvider,
  maxTokens: number = 2000
) {
  try {
    const apiKey = process.env[`${model.toUpperCase()}_API_KEY`] || process.env.ANTHROPIC_API_KEY || ""
    
    const response = await callLLM<string>(prompt, {
      provider: model as "together" | "anthropic" | "openai",
      apiKey,
      maxTokens,
      temperature: 0.7,
      modelSize: model === "together" ? "large" : "medium"
    })
    
    return response?.trim() || null
  } catch (error) {
    logger.error(`Error calling ${model}:`, error)
    return null
  }
}
