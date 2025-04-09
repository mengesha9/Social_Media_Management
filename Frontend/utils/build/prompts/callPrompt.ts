import { parseJsonSafely } from "./parseJsonSafely"
import { withRetry } from "./withRetry"

export const callPrompt = async <T>(prompt: string) => {
  return withRetry(
    async () => {
      const response = await fetch(
        "https://api.together.xyz/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.TOGETHER_API_KEY}`,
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
    },
    3,
    (error, attempt) => {
      console.error(`Attempt ${attempt} failed:`, error)
      if (attempt < 3) {
        console.log(`Retrying... (attempt ${attempt + 1}/3)`)
      }
    }
  )
}
