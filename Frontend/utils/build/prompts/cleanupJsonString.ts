export const cleanupJsonString = (str: string): string => {
  // First try to find JSON between ```json and ``` markers
  const jsonBlockMatch = str.match(/```(?:json)?\n?([\s\S]*?)\n?```/)
  if (jsonBlockMatch) {
    str = jsonBlockMatch[1]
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
    } else {
      throw new Error(
        "Invalid JSON structure - could not find valid JSON brackets"
      )
    }
  }

  // Fix common JSON issues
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
    throw new Error(
      `Unbalanced JSON structure: ${openBrackets} opening brackets vs ${closeBrackets} closing brackets`
    )
  }

  return cleaned
}
