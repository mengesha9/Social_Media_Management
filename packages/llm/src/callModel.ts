import { OptionsParams } from "./index"
import { zodToXML } from "./XMLUtils"
import { zodResponseFormat } from "openai/helpers/zod"
import logger from "@squib/logger"

// for retrying incase it added the fence

const defaultOptions = {
  provider: "anthropic" as "anthropic" | "openai" | "together" | "vision",
  modelSize: "small" as "small" | "medium" | "large",
  maxTokens: 2000,
  temperature: 0.7,
  apiKey: undefined,
  zodSchema: undefined,
}

const modelMap = {
  anthropic: {
    small: "claude-3-5-haiku-20241022",
    medium: "claude-3-5-sonnet-20240620",
    large: "claude-sonnet-4-20250514",
    vision: "claude-sonnet-4-20250514",
  },
  openai: {
    small: "gpt-4o-mini",
    medium: "gpt-4o",
    large: "gpt-4o-2024-08-06",
    vision: "gpt-4.1-mini",
  },
  together: {
    small: "together-ai/llama-3.1-8b-instruct",
    medium: "together-ai/llama-3.1-8b-instruct",
    large: "together-ai/llama-3.1-8b-instruct",
  },
}

export async function callModel(prompt: string, optionsParams: OptionsParams) {
  try {
    const options = { ...defaultOptions, ...optionsParams }

    let systemPrompt = options.systemPrompt
    if (options.zodSchema && !systemPrompt) {
      systemPrompt = zodToXML(options.zodSchema)
    } else if (options.zodSchema && systemPrompt) {
      systemPrompt = `${systemPrompt}\n\n${zodToXML(options.zodSchema)}`
    }

    let model
    let response

    switch (options.provider) {
      case "anthropic":
        const Anthropic = (await import("@anthropic-ai/sdk")).default
        model = new Anthropic({ apiKey: options.apiKey })
        response = await model.messages.create({
          model: modelMap.anthropic[options.modelSize],
          system: systemPrompt ? systemPrompt : undefined,
          messages: [{ role: "user", content: prompt }],
          max_tokens: options.maxTokens,
          temperature: options.temperature,
        })
        return response.content[0].type === "text"
          ? response.content[0].text
          : null

      case "openai":
        const OpenAI = (await import("openai")).default
        model = new OpenAI({ apiKey: options.apiKey })
        response = await model.chat.completions.create({
          model: modelMap.openai[options.modelSize],
          messages: systemPrompt
            ? [
                { role: "developer", content: systemPrompt },
                { role: "user", content: prompt },
              ]
            : [{ role: "user", content: prompt }],
        })
        return response.choices[0].message.content
          ? response.choices[0].message.content
          : null
      case "together":
        const Together = (await import("together-ai")).default
        model = new Together({ apiKey: options.apiKey })
        response = await model.chat.completions.create({
          model: modelMap.together[options.modelSize],
          messages: systemPrompt
            ? [
                { role: "system", content: systemPrompt },
                { role: "user", content: prompt },
              ]
            : [{ role: "user", content: prompt }],
        })
        return response.choices[0].text ? response.choices[0].text : null

      case "openai-vision":
        const OpenAIVision = (await import("openai")).default
        model = new OpenAIVision({ apiKey: options.apiKey })
        
        if (!options.zodSchema) {
          logger.error("[callModel] Vision provider requires zodSchema")
          return null
        }
        
        response = await model.chat.completions.create({
          model: modelMap.openai.vision,
          messages: [{
              role: "user",
              content: systemPrompt ? [
                { type: "text", text: systemPrompt },
                { type: "image_url", image_url: { url: prompt } }
              ] : [
                { type: "image_url", image_url: { url: prompt } },
              ]
          }],
          response_format: zodResponseFormat(options.zodSchema, "imageSummary"),
          
        })
        return response.choices[0].message.content
          ? response.choices[0].message.content
          : null

      case "anthropic-vision":
        const AnthropicVision = (await import("@anthropic-ai/sdk")).default
        model = new AnthropicVision({ apiKey: options.apiKey })
        response = await model.messages.create({
          model: modelMap.anthropic.vision,
          system: systemPrompt ? systemPrompt : undefined,
          messages: [{ role: "user", content: prompt }],
          max_tokens: options.maxTokens,
          temperature: options.temperature,
        })
        return response.content[0].type === "text"
          ? response.content[0].text
          : null
      default:
        logger.error("[callModel] Invalid provider")
        return null
    }
  } catch (error) {
    logger.error("[callModel] Error calling model", error)
    return null
  }
}
