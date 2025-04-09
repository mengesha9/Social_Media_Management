import { cleanupJsonString } from "./cleanupJsonString"

export const parseJsonSafely = <T>(jsonString: string): T => {
  try {
    const cleanedJson = cleanupJsonString(jsonString)
    try {
      return JSON.parse(cleanedJson) as T
    } catch (parseError) {
      // If parsing fails, try to identify the problematic area
      console.error("JSON parse error:", parseError)

      // Try to find the position where the error occurred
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
    console.error("Error in JSON cleanup/parsing:", error)
    throw new Error(
      `Failed to parse JSON: ${error instanceof Error ? error.message : "Unknown error"}`
    )
  }
}
