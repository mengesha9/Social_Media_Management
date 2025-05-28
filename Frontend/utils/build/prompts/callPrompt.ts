"use server"

import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { parseJsonSafely } from "./parseJsonSafely"
import { withRetry } from "./withRetry"

export const callPrompt = async <T>(prompt: string) => {
  const togetherApiKey = getPrivateEnv("TOGETHER_API_KEY")

  if (!togetherApiKey) {
    throw new Error("TOGETHER_API_KEY is not set")
  }

  return withRetry(async () => {
    const response = await fetch(
      "https://api.together.xyz/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${togetherApiKey}`,
        },
        body: JSON.stringify({
          model: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
          messages: [
            {
              role: "system",
              content:
                "You are a JSON generator that ONLY outputs valid JSON. No explanations, no markdown, no additional text - just the JSON.",
            },
            {
              role: "user",
              content: prompt,
            },
          ],
          temperature: 0.7,
          max_tokens: 4000,
        }),
      }
    )

    if (!response.ok) {
      throw new Error(`API error: ${response.statusText}`)
    }

    const data = await response.json()
    if (!data.choices?.[0]?.message?.content) {
      throw new Error("Invalid or empty API response")
    }

    return parseJsonSafely<T>(data.choices[0].message.content)
  }, 3)
}
