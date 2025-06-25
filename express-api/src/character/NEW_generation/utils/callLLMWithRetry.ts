import CHARACTER_GEN_CONFIG, { LLMProvider } from "../character-gen-config"
import getModelApi from "./getModelApi"

async function callLLM(
  prompt: string,
  model: LLMProvider,
  maxTokens: number = 2000,
  systemPrompt?: string
) {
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
    console.error(`Error calling ${model}:`, error)
    return null
  }
}

export default async function callLLMWithRetry<T>(
  prompt: string,
  maxTokens: number,
  dontParse: boolean = false,
  systemPrompt?: string
): Promise<T | null> {
  const maxTimeout = CHARACTER_GEN_CONFIG.maxTimeout
  const maxRetries = CHARACTER_GEN_CONFIG.maxRetries

  let retryCount = 0

  while (retryCount < maxRetries) {
    let response: any = null
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("Timeout")), maxTimeout)
      })

      response = await Promise.race([
        callLLM(
          prompt,
          CHARACTER_GEN_CONFIG.llmProvider,
          maxTokens,
          systemPrompt
        ),
        timeoutPromise,
      ])

      if (response && dontParse) {
        return response as T
      }
      if (response) {
        let parsedResponse: any
        let parseAttempts = 0
        const maxParseAttempts = 3

        while (parseAttempts < maxParseAttempts) {
          try {
            parsedResponse = JSON.parse(response)
            return parsedResponse as T
          } catch (parseError) {
            console.log("Full reponse on failiure", response)
            parseAttempts++

            if (parseAttempts >= maxParseAttempts) {
              throw parseError
            }

            // Try to clean up the response by removing markdown code blocks
            const cleanedResponse = response
              .replace(/```json\s*/gi, "")
              .replace(/```\s*/gi, "")
              .trim()

            try {
              parsedResponse = JSON.parse(cleanedResponse)
              return parsedResponse as T
            } catch (secondParseError) {
              // do nothing and continue to next retry
            }
          }
        }
      }

      throw new Error("No response from LLM")
    } catch (error) {
      retryCount++

      if (retryCount >= maxRetries) {
        console.error(`[Call LLM] Failed after ${maxRetries} retries`)
        return null
      }
      console.error(`[Call LLM] LLM call attempt ${retryCount} failed:`, error)

      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }
  return null
}
