export function cleanupJsonString(str: string): string {
  console.log("=== Starting JSON cleanup ===")
  console.log("Original string:", str)
  console.log("Original length:", str.length)

  // First try to find JSON between ```json and ``` markers
  const jsonBlockMatch = str.match(/```(?:json)?\n?([\s\S]*?)\n?```/)
  if (jsonBlockMatch) {
    console.log("Found JSON block between markers")
    str = jsonBlockMatch[1]
    console.log("Extracted JSON block:", str)
  }

  // Trim whitespace
  str = str.trim()

  // Check if it's an array or object
  const isArray = str.startsWith("[") && str.endsWith("]")
  const isObject = str.startsWith("{") && str.endsWith("}")

  if (!isArray && !isObject) {
    // Try to find the first { or [ and last } or ]
    const firstBracket = str.match(/[{\[]/)?.[0]
    const lastBracket = str.match(/[}\]]/)?.[0]

    if (firstBracket && lastBracket) {
      const startIndex = str.indexOf(firstBracket)
      const endIndex = str.lastIndexOf(lastBracket) + 1
      str = str.slice(startIndex, endIndex)
      console.log("Extracted JSON-like structure:", str)
    } else {
      console.error("String is neither an array nor an object")
      throw new Error(
        "Invalid JSON structure - could not find valid JSON brackets"
      )
    }
  }

  // Fix common JSON issues
  console.log("Applying JSON fixes...")
  const cleaned = str
    .replace(/\n/g, " ") // Replace newlines with spaces first
    .replace(/,(\s*[}\]])/g, "$1") // Remove trailing commas
    .replace(/([{,])\s*!?([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":') // Quote unquoted keys and remove ! from field names
    .replace(/:\s*'([^']*)'/g, ':"$1"') // Convert single quotes to double
    .replace(/\\n/g, " ") // Replace escaped newlines with spaces
    .replace(/\s+/g, " ") // Normalize whitespace
    .replace(/,\s*,/g, ",") // Remove duplicate commas
    .replace(/\[\s*,/g, "[") // Remove leading commas in arrays
    .replace(/,\s*\]/g, "]") // Remove trailing commas in arrays
    .replace(/{\s*,/g, "{") // Remove leading commas in objects
    .replace(/,\s*}/g, "}") // Remove trailing commas in objects
    .trim()

  // Validate brackets/braces are balanced
  const openBrackets = (cleaned.match(/[\[{]/g) || []).length
  const closeBrackets = (cleaned.match(/[\]}]/g) || []).length

  if (openBrackets !== closeBrackets) {
    console.error("Unbalanced brackets/braces", { openBrackets, closeBrackets })
    throw new Error(
      `Unbalanced JSON structure: ${openBrackets} opening brackets vs ${closeBrackets} closing brackets`
    )
  }

  console.log("Final cleaned string:", cleaned)
  console.log("Final length:", cleaned.length)
  console.log("=== Cleanup complete ===")
  return cleaned
}

export function parseJsonSafely<T>(jsonString: string): T {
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
