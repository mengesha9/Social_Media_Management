import { cleanupJsonString } from "./cleanupJsonString"

export const parseJsonSafely = <T>(jsonString: string): T => {
  try {
    const cleanedJson = cleanupJsonString(jsonString)
    try {
      return JSON.parse(cleanedJson) as T
    } catch (parseError) {
      if (parseError instanceof SyntaxError) {
        const match = parseError.message.match(/position (\d+)/)
        if (match) {
          const position = parseInt(match[1])
          const context = cleanedJson.slice(
            Math.max(0, position - 20),
            position + 20
          )
          throw new Error(
            `JSON parse error near: ...${context}... (${parseError.message})`
          )
        }
      }
      throw parseError
    }
  } catch (error) {
    throw new Error(
      `Failed to parse JSON: ${error instanceof Error ? error.message : "Unknown error"}`
    )
  }
}
