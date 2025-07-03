import z, { ZodSchema } from "zod"
import CHARACTER_GEN_CONFIG from "../character-gen-config"
import getModelApi from "./getModelApi"

async function callLLM<T>(
  prompt: string,
  maxTokens: number = 2000,
  systemPrompt?: string
) {
  const model = CHARACTER_GEN_CONFIG.llmProvider
  try {
    const { data: client, error: clientError } = await getModelApi(model)
    if (clientError || !client) {
      console.error(`Error getting model api for ${model}:`, clientError)
      return null
    }
    let response: any

    switch (model) {
      case "together":
        response = await client.chat.completions.create({
          model: "meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo",
          messages: systemPrompt
            ? [
                { role: "system", content: systemPrompt },
                { role: "user", content: prompt },
              ]
            : [{ role: "user", content: prompt }],
          max_tokens: maxTokens,
          temperature: 0.7,
        })
        return response.choices[0]?.message?.content?.trim()

      case "anthropic":
        response = await client.messages.create({
          model: "claude-sonnet-4-20250514",
          max_tokens: maxTokens,
          temperature: 0.7,
          system: systemPrompt,
          messages: [{ role: "user", content: prompt }],
        })

        return response.content[0]?.text?.trim()

      case "openai":
        response = await client.chat.completions.create({
          model: "gpt-4o-mini",
          messages: systemPrompt
            ? [
                { role: "system", content: systemPrompt },
                { role: "user", content: prompt },
              ]
            : [{ role: "user", content: prompt }],
          max_tokens: maxTokens,
          temperature: 0.7,
        });
        return response.choices[0]?.message?.content?.trim()
    }
  } catch (error) {
    console.error(`Error calling ${model}:`, error)
    return null
  }
}

export function zodSchemaToString(schema: z.ZodTypeAny): string {
  function generateExample(schema: z.ZodTypeAny, arrayIndex?: number): any {
    const zodType = schema._def.typeName

    switch (zodType) {
      case "ZodString":
        return arrayIndex !== undefined ? `string ${arrayIndex + 1}` : "string"

      case "ZodNumber":
        return arrayIndex !== undefined ? arrayIndex + 1 : 42

      case "ZodBoolean":
        return true

      case "ZodArray":
        const itemSchema = schema._def.type
        return Array.from({ length: 3 }, (_, i) =>
          generateExample(itemSchema, i)
        )

      case "ZodObject":
        const shape = schema._def.shape()
        const result: Record<string, any> = {}

        for (const [key, fieldSchema] of Object.entries(shape)) {
          result[key] = generateExample(fieldSchema as z.ZodTypeAny)
        }

        return result

      case "ZodOptional":
        return generateExample(schema._def.innerType, arrayIndex)

      case "ZodNullable":
        return generateExample(schema._def.innerType, arrayIndex)

      case "ZodEnum":
        const enumValues = schema._def.values
        return `${enumValues.map((value: string) => `"${value}"`).join(" | ")}`

      case "ZodLiteral":
        return schema._def.value

      case "ZodDate":
        return "2024-01-01T00:00:00.000Z"

      case "ZodUnion":
        // Use the first type in the union
        return generateExample(schema._def.options[0], arrayIndex)

      default:
        return `unknown_${zodType}`
    }
  }

  const example = generateExample(schema)
  return JSON.stringify(example, null, 2)
}

function stripJsonMarkdown(input: string) {
  const startFence = "```json"
  const endFence = "```"

  if (input.startsWith(startFence)) {
    // Remove start fence and any following newline
    let content = input.slice(startFence.length)
    if (content.startsWith("\n")) {
      content = content.slice(1)
    }

    // Remove trailing fence and any preceding newline
    if (content.endsWith(endFence)) {
      content = content.slice(0, -endFence.length)
      if (content.endsWith("\n")) {
        content = content.slice(0, -1)
      }
    }

    return content
  }

  return input
}

export default async function callLLMWithRetry<T>(
  prompt: string,
  data: {
    maxTokens?: number
    systemPrompt?: string
    maxTimeout?: number
    zodSchema?: ZodSchema<T>
  } = {
    maxTokens: 2000,
  }
): Promise<T | null> {
  const maxTimeout = data.maxTimeout || CHARACTER_GEN_CONFIG.maxTimeout
  const maxRetries = CHARACTER_GEN_CONFIG.maxRetries
  if (data.zodSchema && !data.systemPrompt) {
    data.systemPrompt = `ONLY RESPOND WITH A VALID JSON OBJECT. Do not include any other text, formatting, or explanation. Format: ${zodSchemaToString(data.zodSchema)}`
  }

  let retryCount = 0

  while (retryCount < maxRetries) {
    retryCount++
    let response: any = null

    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("Timeout")), maxTimeout)
      })

      response = await Promise.race([
        callLLM<T>(
          prompt,

          data.maxTokens,
          data.systemPrompt
        ),
        timeoutPromise,
      ])

      if (response && !data.zodSchema) {
        return stripJsonMarkdown(response) as T
      }
      if (response && data.zodSchema) {
        const rawJsonResponse = JSON.parse(stripJsonMarkdown(response))
        const parsedResponse = data.zodSchema.parse(rawJsonResponse) as T
        return parsedResponse
      }

      throw new Error("No response from LLM")
    } catch (error) {
      if (retryCount >= maxRetries) {
        console.error(`[Call LLM] Failed after ${maxRetries} retries`)
        return null
      }
      if (error instanceof Error && error.message === "Timeout") {
        console.error(`[Call LLM] Timeout after ${maxTimeout}ms`)
      } else {
        console.error(
          `[Call LLM] LLM call attempt ${retryCount} failed with response: `,
          response
        )
      }

      await new Promise((resolve) => setTimeout(resolve, 5000))
    }
  }
  return null
}
