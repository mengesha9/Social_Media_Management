export function stripKnowledgeMarkers(text: string | undefined | null): string {
  if (!text) {
    return ""
  }

  const withoutMarkers = text.replace(/\[KB\d+\]/g, "")

  // Collapse extra spaces while preserving intentional newlines
  const normalizedWhitespace = withoutMarkers
    .replace(/[ \t]+/g, " ")
    .replace(/[ \t]*\n[ \t]*/g, "\n")

  return normalizedWhitespace.trim()
}
