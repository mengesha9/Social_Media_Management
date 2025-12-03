/**
 * Decode HTML entities in text content
 * Converts HTML entities like &lt; &gt; &amp; &quot; &#39; back to their original characters
 */
export function decodeHtmlEntities(text: string): string {
  if (!text || typeof text !== "string") {
    return text || ""
  }

  // Create a temporary DOM element to leverage the browser's built-in HTML entity decoding
  const textArea = document.createElement("textarea")
  textArea.innerHTML = text
  return textArea.value
}

/**
 * Safely process text content by decoding HTML entities
 * This ensures that symbols like < > & " ' are displayed correctly
 * Handles undefined/null values gracefully
 */
export function processTextContent(text: string | undefined | null): string {
  const decoded = decodeHtmlEntities(text || "")
  if (!decoded) return ""

  // Remove knowledge base markers like [KB1], [KB12] from display copy
  const withoutMarkers = decoded.replace(/\s*\[KB\d+\]/gi, "")

  // Collapse redundant whitespace introduced by marker removal while preserving newlines
  return withoutMarkers
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+\n/g, "\n")
    .replace(/\n\s+/g, "\n")
}

/**
 * Count only visible characters in text (letters, numbers, punctuation)
 * Excludes spaces, tabs, line breaks, and other whitespace characters
 * This matches backend validation logic to prevent frontend/backend mismatches
 */
export function countVisibleCharacters(text: string | undefined | null): number {
  if (!text || typeof text !== "string") {
    return 0
  }

  // Remove all whitespace characters (spaces, tabs, newlines, etc.)
  return text.replace(/\s/g, "").length
}
