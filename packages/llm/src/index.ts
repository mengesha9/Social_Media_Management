import logger from "@squib/logger"
import { config } from "dotenv"
import fs from "fs"
import path from "path"
import { ZodSchema } from "zod"
import { callModel } from "./callModel"
import { stripJsonMarkdown, stripXMLHeaderTag } from "./utils"
import { XMLTextToJSON, zodToXML } from "./XMLUtils"

config({ path: "../.env" })

const showAllErrors = true
const saveAllResponses = false

export type GeminiVideoInput = {
  type: "video"
  mimeType: string
  data?: string // Base64 encoded video data
  fileUri?: string // Google Cloud Storage URI (gs://...) or File API URI
}

export type OptionsParams = {
  provider?:
    | "together"
    | "anthropic"
    | "openai"
    | "openai-vision"
    | "anthropic-vision"
    | "gemini-video"
    | "groq"
    | "cerebras"
  modelSize?: "small" | "medium" | "large"
  maxTokens?: number
  temperature?: number
  systemPrompt?: string
  apiKey: string
  maxRetries?: number
  maxTimeout?: number
  zodSchema?: ZodSchema<any>
  // Optional convenience: pass agentId here for PromptLayer enrichment
  agentId?: string
  // For gemini-video provider: video input data
  videoInput?: GeminiVideoInput
  tracking?: {
    agentId?: string
    flowId?: string
    flowType?: "single-step" | "multi-step" | "agent-workflow" | "chain"
    step?: number
    totalSteps?: number
    userId?: string
    groupId?: number
    tags?: string[]
    plRequestId?: string
    plProxied?: boolean
    promptName?: string
    promptInputVariables?: Record<string, any>
    version?: number
    label?: string
    metadata?: Record<string, string>
  }
}

export { XMLTextToJSON, zodToXML } from "./XMLUtils"

// Lightweight observer interface for external instrumentation (e.g., PromptLayer)
export type LLMObserver = {
  onStart?: (payload: {
    prompt: string
    options: OptionsParams
    timestamp: number
  }) => void | Promise<void>
  onSuccess?: (payload: {
    prompt: string
    options: OptionsParams
    response: unknown
    parsedResponse: unknown
    latencyMs: number
    timestamp: number
  }) => void | Promise<void>
  onError?: (payload: {
    prompt: string
    options: OptionsParams
    error: unknown
    latencyMs: number
    timestamp: number
  }) => void | Promise<void>
}

let llmObserver: LLMObserver | null = null

export function setLLMObserver(observer: LLMObserver | null) {
  llmObserver = observer
}

export function getLLMObserver() {
  return llmObserver
}

export default async function callLLM<T>(
  prompt: string,
  optionsParams: OptionsParams,
): Promise<T | null> {
  if (!optionsParams.apiKey) {
    logger.error("API key is not set", optionsParams)
    throw new Error("API key is not set")
  }

  const maxRetries = optionsParams.maxRetries || 3
  let maxTimeout = optionsParams.maxTimeout || 30000 // 15 seconds
  let retryCount = 0
  let finalResponse: T | null = null
  let errors = []
  const sysPrompt = optionsParams.zodSchema
    ? zodToXML(optionsParams.zodSchema)
    : optionsParams.systemPrompt

  const startTs = Date.now()
  try {
    if (llmObserver?.onStart) {
      // Fire and forget
      Promise.resolve(
        llmObserver.onStart({ prompt, options: optionsParams, timestamp: startTs }),
      ).catch(() => {})
    }
  } catch {}

  while (retryCount < maxRetries) {
    retryCount++
    try {
      // If a PromptLayer observer is registered and offers DB enrichment, use it
      if (llmObserver && typeof (llmObserver as any).enrichTrackingFromDb === "function") {
        const enricher = (llmObserver as any).enrichTrackingFromDb.bind(llmObserver)
        const agentIdCandidate = (optionsParams as any).agentId
        optionsParams.tracking = await enricher({
          userId: optionsParams.tracking?.userId,
          agentId: agentIdCandidate,
          tracking: optionsParams.tracking,
        })
      }
    } catch {}
    const response = await Promise.race([
      callModel(prompt, optionsParams),
      new Promise<null>((_, reject) => setTimeout(() => reject(new Error("Timeout")), maxTimeout)),
    ]).catch(() => {
      maxTimeout *= 2 // Double the timeout for next retry
      return null
    })
    if (!response) {
      errors.push({
        iteration: retryCount,
        prompt: prompt,
        systemPrompt: sysPrompt,
        maxTimeout: maxTimeout,
        message: "Model timed out",
      })
      continue
    }
    try {
      if (
        optionsParams.zodSchema &&
        optionsParams.provider !== "openai-vision" &&
        optionsParams.provider !== "anthropic-vision"
      ) {
        // Gemini returns JSON directly, other providers return XML
        if (optionsParams.provider === "gemini-video") {
          // Parse JSON directly from Gemini response
          const fencesRemoved = stripJsonMarkdown(response)
          let parsed: unknown
          try {
            parsed = JSON.parse(fencesRemoved)
          } catch (e) {
            if (showAllErrors) {
              errors.push({
                iteration: retryCount,
                prompt: prompt,
                systemPrompt: sysPrompt,
                response: response,
                maxTokens: optionsParams.maxTokens,
                message: "JSON parsing failed for gemini-video",
                error: e,
              })
            }
            continue
          }
          const zodParsed = optionsParams.zodSchema?.safeParse(parsed)
          if (!zodParsed?.success) {
            if (showAllErrors) {
              errors.push({
                iteration: retryCount,
                prompt: prompt,
                systemPrompt: sysPrompt,
                response: response,
                parsedData: parsed,
                maxTokens: optionsParams.maxTokens,
                message: "Zod validation failed for gemini-video",
                error: zodParsed.error,
              })
            }
            continue
          }
          finalResponse = zodParsed.data as T
        } else {
          // XML parsing for other providers
          const fencesRemoved = stripJsonMarkdown(response)
          const xmlTagRemoved = stripXMLHeaderTag(fencesRemoved)
          const xml = XMLTextToJSON(xmlTagRemoved, optionsParams.zodSchema)
          if (!xml) {
            // Log XML parsing failures for debugging
            logger.warn(
              `[@squib/llm] XML parsing failed for ${optionsParams.provider || "unknown"} provider`,
              {
                responsePreview: response?.substring(0, 500),
                cleanedXmlPreview: xmlTagRemoved?.substring(0, 500),
              },
            )
            if (showAllErrors) {
              errors.push({
                iteration: retryCount,
                prompt: prompt,
                systemPrompt: sysPrompt,
                response: response,
                rawXML: xmlTagRemoved,
                maxTokens: optionsParams.maxTokens,
                message: "XML parsing failed",
              })
            }
            continue // Always continue on XML parsing failure
          }
          const zodParsed = optionsParams.zodSchema?.safeParse(xml)
          if (!zodParsed?.success) {
            logger.warn(
              `[@squib/llm] Zod validation failed for ${optionsParams.provider || "unknown"} provider`,
              {
                zodErrors: zodParsed.error?.errors?.slice(0, 5),
                parsedDataPreview: JSON.stringify(xml)?.substring(0, 300),
              },
            )
            if (showAllErrors) {
              errors.push({
                iteration: retryCount,
                prompt: prompt,
                systemPrompt: sysPrompt,
                response: response,
                rawXML: xmlTagRemoved,
                parsedData: xml,
                maxTokens: optionsParams.maxTokens,
                message: "Zod validation failed",
                error: zodParsed.error,
              })
            }
            continue
          }
          finalResponse = zodParsed.data as T
        }
      } else {
        finalResponse = response as T
      }
      break
    } catch (error) {
      if (showAllErrors) {
        errors.push({
          iteration: retryCount,
          prompt: prompt,
          systemPrompt: sysPrompt,
          response: response,
          maxTokens: optionsParams.maxTokens,
          message: "Error in catch block",
          error: error,
        })
      }
      continue
    }
  }

  // Validation-error fallback: if cerebras/groq failed validation, try anthropic
  const validationFallbackProviders: Record<string, string> = {
    cerebras: "anthropic",
    groq: "anthropic",
  }

  if (
    !finalResponse &&
    optionsParams.zodSchema &&
    optionsParams.provider &&
    validationFallbackProviders[optionsParams.provider]
  ) {
    const fallbackProvider = validationFallbackProviders[optionsParams.provider]
    logger.info(
      `[@squib/llm] ${optionsParams.provider} failed validation after ${retryCount} attempts, falling back to ${fallbackProvider}`,
    )

    // Recursively call with fallback provider
    const fallbackOptions = {
      ...optionsParams,
      provider: fallbackProvider as OptionsParams["provider"],
      apiKey: process.env.ANTHROPIC_API_KEY || optionsParams.apiKey,
    }

    try {
      finalResponse = await callLLM<T>(prompt, fallbackOptions)
      if (finalResponse) {
        logger.info(`[@squib/llm] Fallback to ${fallbackProvider} succeeded`)
      }
    } catch (fallbackError) {
      logger.error(`[@squib/llm] Fallback to ${fallbackProvider} also failed`, fallbackError)
    }
  }

  if (!finalResponse) {
    const lastError = errors[errors.length - 1]
    logger.error(
      `[@squib/llm] Failed to get a valid response from the model after ${retryCount} attempts`,
      {
        provider: optionsParams.provider || "anthropic",
        attempts: retryCount,
        lastErrorMessage: lastError?.message,
        lastErrorResponse: lastError?.response?.substring?.(0, 500),
      },
    )
    const latency = Date.now() - startTs
    try {
      if (llmObserver?.onError) {
        Promise.resolve(
          llmObserver.onError({
            prompt,
            options: optionsParams,
            error: errors[errors.length - 1] || new Error("no_response"),
            latencyMs: latency,
            timestamp: Date.now(),
          }),
        ).catch(() => {})
      }
    } catch {}
  }
  if (errors.length > 0 && showAllErrors) {
    writeErrorsToFile(errors)
  }

  if (saveAllResponses) {
    writeResponsesToFile(prompt, sysPrompt, finalResponse)
  }

  const endTs = Date.now()
  const latency = endTs - startTs
  try {
    if (finalResponse && llmObserver?.onSuccess) {
      Promise.resolve(
        llmObserver.onSuccess({
          prompt,
          options: optionsParams,
          response: undefined, // raw already normalized in callModel
          parsedResponse: finalResponse,
          latencyMs: latency,
          timestamp: endTs,
        }),
      ).catch(() => {})
    }
  } catch {}

  return finalResponse
}

const writeResponsesToFile = (prompt: string, systemPrompt: string | undefined, response: any) => {
  try {
    const currentFileUrl = import.meta.url
    const currentDir = path.dirname(new URL(currentFileUrl).pathname)

    // For Windows, remove the leading slash if present
    const normalizedDir =
      process.platform === "win32" && currentDir.startsWith("/") ? currentDir.slice(1) : currentDir

    const responsesDir = path.join(normalizedDir, "..", "llm-responses")

    if (!fs.existsSync(responsesDir)) {
      fs.mkdirSync(responsesDir, { recursive: true })
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
    const responseFileName = `llm-responses-${timestamp}.json`
    const responseFilePath = path.join(responsesDir, responseFileName)

    fs.writeFileSync(responseFilePath, JSON.stringify({ prompt, systemPrompt, response }, null, 2))
  } catch (writeError) {
    logger.error("[@squib/llm] Failed to write response file:", writeError)
  }
}

const writeErrorsToFile = (errors: any[]) => {
  try {
    const currentFileUrl = import.meta.url
    const currentDir = path.dirname(new URL(currentFileUrl).pathname)

    // For Windows, remove the leading slash if present
    const normalizedDir =
      process.platform === "win32" && currentDir.startsWith("/") ? currentDir.slice(1) : currentDir

    const errorsDir = path.join(normalizedDir, "..", "llm-errors")

    if (!fs.existsSync(errorsDir)) {
      fs.mkdirSync(errorsDir, { recursive: true })
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
    const errorFileName = `llm-errors-${timestamp}.json`
    const errorFilePath = path.join(errorsDir, errorFileName)

    fs.writeFileSync(errorFilePath, JSON.stringify(errors, null, 2))
  } catch (writeError) {
    logger.error("[@squib/llm] Failed to write error file:", writeError)
  }
}
