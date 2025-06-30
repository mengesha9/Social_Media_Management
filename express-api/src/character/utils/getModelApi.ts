import { LLMProvider } from "../../data/CONFIG-character-build"

export default async function getModelApi(provider: LLMProvider) {
  let client: any
  let apiKey: string | undefined

  switch (provider) {
    case "together":
      const Together = (await import("together-ai")).default
      apiKey = process.env.TOGETHER_API_KEY
      if (!apiKey) {
        return {
          data: null,
          error: "TOGETHER_API_KEY not set",
        }
      }
      client = new Together({ apiKey })
      break

    case "anthropic":
      const Anthropic = (await import("@anthropic-ai/sdk")).default
      apiKey = process.env.CHARACTER_GEN_ANTHROPIC_KEY
      if (!apiKey) {
        return {
          data: null,
          error: "CHARACTER_GEN_ANTHROPIC_KEY not set",
        }
      }
      client = new Anthropic({ apiKey })
      break

    case "openai":
      const OpenAI = (await import("openai")).default
      apiKey = process.env.OPENAI_API_KEY
      if (!apiKey) {
        return {
          data: null,
          error: "OPENAI_API_KEY not set",
        }
      }
      client = new OpenAI({ apiKey })
      break

    default:
      return {
        data: null,
        error: `Unsupported provider: ${provider}`,
      }
  }

  return {
    data: client,
    error: null,
  }
}
