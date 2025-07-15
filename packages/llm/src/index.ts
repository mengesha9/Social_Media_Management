import { ZodSchema } from "zod"
import { callModel } from "./callModel"
import { XMLTextToJSON, zodToXML } from "./XMLUtils"
import { stripJsonMarkdown, stripXMLHeaderTag } from "./utils"
import logger from "@squib/logger"
import fs from "fs"
import path from "path"
import { config } from "dotenv"

config({ path: "../.env" })

const showAllErrors = process.env.NODE_ENV === "development"

if (showAllErrors) {
  console.log("[@squib/llm] Showing all errors bc NODE_ENV is set to 'development'")
}

export type OptionsParams = {
  provider?: "together" | "anthropic" | "openai"
  modelSize?: "small" | "medium" | "large"
  maxTokens?: number
  temperature?: number
  systemPrompt?: string
  apiKey: string
  maxRetries?: number
  maxTimeout?: number
  zodSchema?: ZodSchema<any>
}

export default async function callLLM<T>(prompt: string, optionsParams: OptionsParams) {
  if (!optionsParams.apiKey) {
    logger.error("API key is not set", optionsParams)
    throw new Error("API key is not set")
  }

  const maxRetries = optionsParams.maxRetries || 3
  let maxTimeout = optionsParams.maxTimeout || 15000 // 15 seconds
  let retryCount = 0
  let finalResponse: T | null = null
  let errors = []
  const sysPrompt = optionsParams.zodSchema
    ? zodToXML(optionsParams.zodSchema)
    : optionsParams.systemPrompt

  while (retryCount < maxRetries) {
    retryCount++
    const response = await Promise.race([
      callModel(prompt, optionsParams),
      new Promise<null>((_, reject) => setTimeout(() => reject(new Error("Timeout")), maxTimeout)),
    ]).catch(() => {
      maxTimeout *= 2 // Double the timeout for next retry
      console.error(`[callLLM] Model timed out, retrying after ${Math.round(maxTimeout / 1000)}s`)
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
      if (optionsParams.zodSchema) {
        // just incase
        const fencesRemoved = stripJsonMarkdown(response)
        const xmlTagRemoved = stripXMLHeaderTag(fencesRemoved)
        const xml = XMLTextToJSON(xmlTagRemoved)
        if (!xml) {
          if (showAllErrors) {
            console.error("[@squib/llm] XML parsing failed")
            errors.push({
              iteration: retryCount,
              prompt: prompt,
              systemPrompt: sysPrompt,
              response: response,
              rawXML: xmlTagRemoved,
              maxTokens: optionsParams.maxTokens,
              message: "XML parsing failed",
            })
            continue
          }
        }
        const zodParsed = optionsParams.zodSchema?.safeParse(xml)
        if (!zodParsed?.success) {
          if (showAllErrors) {
            console.error("[@squib/llm] Zod validation failed")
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
      } else {
        finalResponse = response as T
      }
      break
    } catch (error) {
      if (showAllErrors) {
        console.error("[@squib/llm] Error in catch block")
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

  if (!finalResponse) {
    console.error("[@squib/llm] Failed to get a valid response from the model")
  }
  if (errors.length > 0 && showAllErrors) {
    writeErrorsToFile(errors)
  }

  return finalResponse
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
    console.log(`[@squib/llm] Errors written to: ${errorFilePath}`)
  } catch (writeError) {
    console.error("[@squib/llm] Failed to write error file:", writeError)
  }
}
