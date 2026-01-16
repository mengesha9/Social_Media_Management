import logger from "@squib/logger"
import { zodResponseFormat } from "openai/helpers/zod"
import { OptionsParams, getLLMObserver } from "./index"
import { zodToXML } from "./XMLUtils"

// for retrying incase it added the fence

const defaultOptions = {
  provider: "anthropic" as
    | "anthropic"
    | "openai"
    | "together"
    | "vision"
    | "gemini-video"
    | "groq"
    | "cerebras",
  modelSize: "small" as "small" | "medium" | "large",
  maxTokens: 2000,
  temperature: 0.7,
  apiKey: undefined,
  zodSchema: undefined,
}

const modelMap = {
  anthropic: {
    small: "claude-3-5-haiku-20241022",
    medium: "claude-sonnet-4-20250514",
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
  gemini: {
    small: "gemini-2.5-flash",
    medium: "gemini-2.5-flash",
    large: "gemini-2.5-pro",
    video: "gemini-2.5-flash", // Best for video understanding with good rate limits
  },
  groq: {
    small: "moonshotai/kimi-k2-instruct-0905", // Kimi K2 - fast & cheap ($1/M in, $3/M out)
    medium: "moonshotai/kimi-k2-instruct-0905",
    large: "moonshotai/kimi-k2-instruct-0905",
  },
  cerebras: {
    small: "zai-glm-4.7",
    medium: "zai-glm-4.7",
    large: "zai-glm-4.7",
  },
}

// Helper function to check if error is API overload/downtime
function isAPIOverloadError(error: any): boolean {
  if (!error) return false

  // Check for common overload/rate limit status codes
  const overloadStatusCodes = [429, 503, 529]
  if (error.status && overloadStatusCodes.includes(error.status)) {
    return true
  }

  // Check for specific error messages
  const errorMessage = error.message?.toLowerCase() || ""
  const errorType = error.error?.error?.type?.toLowerCase() || ""

  return (
    errorMessage.includes("overloaded") ||
    errorMessage.includes("rate limit") ||
    errorMessage.includes("too many requests") ||
    errorMessage.includes("service unavailable") ||
    errorType.includes("overloaded") ||
    errorType.includes("rate_limit")
  )
}

// Helper function to check if error is model not found (404)
function isModelNotFoundError(error: any): boolean {
  if (!error) return false

  // Check for 404 status code
  if (error.status === 404) {
    return true
  }

  // Check for not_found_error type
  const errorType = error.error?.error?.type?.toLowerCase() || ""
  return errorType.includes("not_found")
}

// Define fallback order for providers
const providerFallbackOrder: Record<string, string[]> = {
  anthropic: ["openai", "together"],
  openai: ["anthropic", "together"],
  together: ["anthropic", "openai"],
  groq: ["openai", "anthropic"], // Groq falls back to OpenAI then Anthropic
  cerebras: ["anthropic", "groq"], // Cerebras falls back to Anthropic then Groq
  "anthropic-vision": ["openai-vision"],
  "openai-vision": ["anthropic-vision"],
  "gemini-video": [], // No fallback for video - Gemini is the primary video processor
}

export async function callModel(prompt: string, optionsParams: OptionsParams) {
  const options = { ...defaultOptions, ...optionsParams }
  const originalProvider = options.provider
  const fallbackProviders = providerFallbackOrder[originalProvider] || []

  // Try original provider first, then fallbacks
  const providersToTry = [originalProvider, ...fallbackProviders]
  const providerErrors: Array<{ provider: string; error: any }> = []

  for (const provider of providersToTry) {
    try {
      if (provider !== originalProvider) {
        logger.info(
          `[callModel] Falling back from ${originalProvider} to ${provider} (attempt ${providersToTry.indexOf(provider) + 1}/${providersToTry.length})`,
        )
      }

      // Update provider for this attempt
      options.provider = provider as typeof options.provider

      let systemPrompt = options.systemPrompt
      if (options.zodSchema && !systemPrompt) {
        systemPrompt = zodToXML(options.zodSchema)
      } else if (options.zodSchema && systemPrompt) {
        systemPrompt = `${systemPrompt}\n\n${zodToXML(options.zodSchema)}`
      }

      let model
      let response

      switch (options.provider) {
        case "anthropic": {
          const observer = getLLMObserver() as any
          if (observer && typeof observer.executeLLM === "function") {
            try {
              const { PromptLayer } = await import("promptlayer")
              const pl = new PromptLayer({ apiKey: process.env.PROMPTLAYER_API_KEY })
              const AnthropicProxy = pl.Anthropic
              const client = new AnthropicProxy({ apiKey: options.apiKey })
              const { response: proxied } = await observer.executeLLM({
                provider: "anthropic",
                model: modelMap.anthropic[options.modelSize],
                input: {
                  inputVariables: {
                    ...(options.tracking?.promptInputVariables || {}),
                    platform:
                      (options.tracking as any)?.metadata?.platform || (options as any)?.platform,
                    client:
                      (options.tracking as any)?.metadata?.platform || (options as any)?.platform,
                  },
                },
                userId: options.tracking?.userId,
                agentId: (options as any).agentId,
                tracking: {
                  tags: options.tracking?.tags,
                  flow: {
                    id: options.tracking?.flowId,
                    type: options.tracking?.flowType,
                    step: options.tracking?.step,
                    totalSteps: options.tracking?.totalSteps,
                  },
                  prompt: {
                    name: options.tracking?.promptName,
                    version: options.tracking?.version,
                    label: options.tracking?.label,
                    inputVars: options.tracking?.promptInputVariables,
                  },
                },
                call: async (extra: any) =>
                  (await client.messages.create({
                    model: modelMap.anthropic[options.modelSize],
                    system: systemPrompt ? systemPrompt : undefined,
                    messages: [{ role: "user", content: prompt }],
                    max_tokens: options.maxTokens,
                    temperature: options.temperature,
                    // @ts-ignore
                    ...extra,
                  })) as any,
              })
              const anthResponse: any = proxied
              return anthResponse.content?.[0]?.type === "text"
                ? anthResponse.content?.[0]?.text
                : null
            } catch (e) {
              logger.warn("[callModel] PromptLayer proxy failed, falling back to native Anthropic")
            }
          }
          const Anthropic = (await import("@anthropic-ai/sdk")).default
          model = new Anthropic({ apiKey: options.apiKey })
          response = await model.messages.create({
            model: modelMap.anthropic[options.modelSize],
            system: systemPrompt ? systemPrompt : undefined,
            messages: [{ role: "user", content: prompt }],
            max_tokens: options.maxTokens,
            temperature: options.temperature,
          })
          return response.content[0].type === "text" ? response.content[0].text : null
        }

        case "openai": {
          const observer = getLLMObserver() as any
          if (observer && typeof observer.executeLLM === "function") {
            try {
              const { PromptLayer } = await import("promptlayer")
              const pl = new PromptLayer({ apiKey: process.env.PROMPTLAYER_API_KEY })
              const OpenAIProxy = pl.OpenAI
              const client = new OpenAIProxy({ apiKey: options.apiKey })
              const { response: proxied } = await observer.executeLLM({
                provider: "openai",
                model: modelMap.openai[options.modelSize],
                input: {
                  inputVariables: options.tracking?.promptInputVariables || {},
                },
                userId: options.tracking?.userId,
                agentId: options.tracking?.agentId,
                tracking: {
                  tags: options.tracking?.tags,
                  flow: {
                    id: options.tracking?.flowId,
                    type: options.tracking?.flowType,
                    step: options.tracking?.step,
                    totalSteps: options.tracking?.totalSteps,
                  },
                  prompt: {
                    name: options.tracking?.promptName,
                    version: options.tracking?.version,
                    label: options.tracking?.label,
                    inputVars: options.tracking?.promptInputVariables,
                  },
                },
                call: async (extra: any) =>
                  (await client.chat.completions.create({
                    model: modelMap.openai[options.modelSize],
                    messages: systemPrompt
                      ? [
                          { role: "developer", content: systemPrompt },
                          { role: "user", content: prompt },
                        ]
                      : [{ role: "user", content: prompt }],
                    max_tokens: options.maxTokens,
                    temperature: options.temperature,
                    // @ts-ignore
                    ...extra,
                  })) as any,
              })
              const oaResponse: any = proxied
              return oaResponse.choices?.[0]?.message?.content
                ? oaResponse.choices?.[0]?.message?.content
                : null
            } catch (e) {
              logger.warn("[callModel] PromptLayer proxy failed, falling back to native OpenAI")
            }
          }
          const OpenAI = (await import("openai")).default
          model = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
          response = await model.chat.completions.create({
            model: modelMap.openai[options.modelSize],
            messages: systemPrompt
              ? [
                  { role: "developer", content: systemPrompt },
                  { role: "user", content: prompt },
                ]
              : [{ role: "user", content: prompt }],
            max_tokens: options.maxTokens,
            temperature: options.temperature,
          })
          return response.choices[0].message.content ? response.choices[0].message.content : null
        }
        case "together":
          const Together = (await import("together-ai")).default
          model = new Together({ apiKey: process.env.TOGETHER_API_KEY })
          response = await model.chat.completions.create({
            model: modelMap.together[options.modelSize],
            messages: systemPrompt
              ? [
                  { role: "system", content: systemPrompt },
                  { role: "user", content: prompt },
                ]
              : [{ role: "user", content: prompt }],
            max_tokens: options.maxTokens,
            temperature: options.temperature,
          })
          return response.choices[0].text ? response.choices[0].text : null

        case "groq": {
          // Groq API - OpenAI-compatible, hosts Kimi K2 and other fast models
          const OpenAIGroq = (await import("openai")).default
          model = new OpenAIGroq({
            apiKey: process.env.GROQ_API_KEY,
            baseURL: "https://api.groq.com/openai/v1",
          })
          response = await model.chat.completions.create({
            model: modelMap.groq[options.modelSize],
            messages: systemPrompt
              ? [
                  { role: "system", content: systemPrompt },
                  { role: "user", content: prompt },
                ]
              : [{ role: "user", content: prompt }],
            max_tokens: options.maxTokens,
            temperature: options.temperature,
          })
          return response.choices[0].message.content ? response.choices[0].message.content : null
        }

        case "cerebras": {
          // Cerebras API - OpenAI-compatible, ultra-fast inference
          const OpenAICerebras = (await import("openai")).default
          model = new OpenAICerebras({
            apiKey: process.env.CEREBRAS_API_KEY,
            baseURL: "https://api.cerebras.ai/v1",
          })
          // Add explicit XML formatting instructions for Cerebras models
          const cerebrasSystemPrompt = systemPrompt
            ? `YOU MUST OUTPUT VALID XML ONLY. NO PROSE, NO EXPLANATIONS.

${systemPrompt}

STRICT XML OUTPUT REQUIREMENTS:
- Your ENTIRE response must be valid, parseable XML
- Start with <root> and end with </root>
- Every opening tag MUST have a closing tag
- Put actual values inside the XML elements, NOT descriptions
- Example correct: <name>John Smith</name>
- Example WRONG: <name>example string</name>
- DO NOT output any text outside the XML structure
- DO NOT use markdown code fences
- DO NOT explain what you're doing`
            : undefined
          // Use lower temperature for structured output
          const cerebrasTemp = Math.min(options.temperature, 0.3)
          response = await model.chat.completions.create({
            model: modelMap.cerebras[options.modelSize],
            messages: cerebrasSystemPrompt
              ? [
                  { role: "system", content: cerebrasSystemPrompt },
                  { role: "user", content: prompt },
                ]
              : [{ role: "user", content: prompt }],
            max_tokens: options.maxTokens,
            temperature: cerebrasTemp,
          })
          return response.choices[0].message.content ? response.choices[0].message.content : null
        }

        case "openai-vision":
          const OpenAIVision = (await import("openai")).default
          model = new OpenAIVision({ apiKey: process.env.OPENAI_API_KEY })

          if (!options.zodSchema) {
            logger.error("[callModel] Vision provider requires zodSchema")
            return null
          }

          response = await model.chat.completions.create({
            model: modelMap.openai.vision,
            messages: [
              {
                role: "user",
                content: systemPrompt
                  ? [
                      { type: "text", text: systemPrompt },
                      { type: "image_url", image_url: { url: prompt } },
                    ]
                  : [{ type: "image_url", image_url: { url: prompt } }],
              },
            ],
            response_format: zodResponseFormat(options.zodSchema, "imageSummary"),
          })
          return response.choices[0].message.content ? response.choices[0].message.content : null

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
          return response.content[0].type === "text" ? response.content[0].text : null

        case "gemini-video": {
          const { GoogleGenerativeAI } = await import("@google/generative-ai")
          const genAI = new GoogleGenerativeAI(options.apiKey)

          const geminiModel = genAI.getGenerativeModel({
            model: modelMap.gemini.video,
            generationConfig: {
              temperature: options.temperature,
              maxOutputTokens: options.maxTokens,
              responseMimeType: options.zodSchema ? "application/json" : "text/plain",
            },
          })

          // Build content parts - video + text prompt
          const contentParts: Array<
            | { text: string }
            | { inlineData: { mimeType: string; data: string } }
            | { fileData: { mimeType: string; fileUri: string } }
          > = []

          // Add video input if provided
          const videoInput = (options as any).videoInput
          if (videoInput) {
            if (videoInput.data) {
              // Inline base64 video data (already provided)
              contentParts.push({
                inlineData: {
                  mimeType: videoInput.mimeType,
                  data: videoInput.data,
                },
              })
            } else if (videoInput.fileUri) {
              // Check if it's a GCS URI (gs://) - use fileData directly
              if (videoInput.fileUri.startsWith("gs://")) {
                contentParts.push({
                  fileData: {
                    mimeType: videoInput.mimeType,
                    fileUri: videoInput.fileUri,
                  },
                })
              } else {
                // HTTPS URL - fetch and convert to base64
                logger.info(
                  `[callModel] Fetching video from URL: ${videoInput.fileUri.substring(0, 50)}...`,
                )
                const response = await fetch(videoInput.fileUri)
                if (!response.ok) {
                  logger.error(
                    `[callModel] Failed to fetch video: ${response.status} ${response.statusText}`,
                  )
                  return null
                }
                const arrayBuffer = await response.arrayBuffer()
                const base64Data = Buffer.from(arrayBuffer).toString("base64")
                logger.info(
                  `[callModel] Video fetched successfully, size: ${(arrayBuffer.byteLength / 1024 / 1024).toFixed(2)} MB`,
                )

                contentParts.push({
                  inlineData: {
                    mimeType: videoInput.mimeType,
                    data: base64Data,
                  },
                })
              }
            }
          }

          // Add the text prompt (with system prompt prepended if exists)
          const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt
          contentParts.push({ text: fullPrompt })

          if (contentParts.length === 1) {
            logger.error(
              "[callModel] gemini-video provider requires videoInput with data or fileUri",
            )
            return null
          }

          const result = await geminiModel.generateContent(contentParts)
          const geminiResponse = result.response
          const text = geminiResponse.text()

          return text || null
        }

        default:
          logger.error("[callModel] Invalid provider")
          return null
      }
    } catch (error) {
      providerErrors.push({ provider, error })

      // Check if this is a model not found error (404)
      if (isModelNotFoundError(error)) {
        const modelName = modelMap[options.provider as keyof typeof modelMap]?.[options.modelSize]
        logger.warn(`[callModel] Model not found (404) with ${provider} (model: ${modelName})`)

        // If this was the last provider in our list, throw the error
        if (provider === providersToTry[providersToTry.length - 1]) {
          logger.error(
            `[callModel] All providers failed - model not found. Original: ${originalProvider}, Tried: ${providersToTry.join(", ")}`,
          )
          throw error
        }

        // Otherwise, try next provider
        logger.info(`[callModel] Falling back to next provider due to model not found`)
        continue
      }

      // Check if this is an API overload error
      if (isAPIOverloadError(error)) {
        const statusCode = (error as any)?.status || (error as any)?.response?.status || "unknown"
        logger.warn(
          `[callModel] API overload/rate limit with ${provider} (status: ${statusCode}) - attempting fallback`,
        )

        // If this was the last provider in our list, throw the error
        if (provider === providersToTry[providersToTry.length - 1]) {
          logger.error(
            `[callModel] All providers failed due to API overload. Original: ${originalProvider}, Tried: ${providersToTry.join(", ")}`,
            {
              originalProvider,
              attemptedProviders: providersToTry,
              errors: providerErrors.map((e) => ({
                provider: e.provider,
                status: (e.error as any)?.status,
              })),
            },
          )
          throw error
        }

        // Otherwise, continue to next provider
        continue
      }

      // For other errors, throw immediately
      const errorMessage = error instanceof Error ? error.message : String(error)
      logger.error(
        `[callModel] Error calling model with ${provider} (original: ${originalProvider}):`,
        {
          provider,
          originalProvider,
          error: errorMessage,
          errorType: error instanceof Error ? error.constructor.name : typeof error,
        },
      )
      throw error
    }
  }

  // If we've exhausted all providers without success
  logger.error(
    `[callModel] All providers failed without throwing. Original: ${originalProvider}, Tried: ${providersToTry.join(", ")}`,
  )
  return null
}
