/**
 * Count only visible characters in text (letters, numbers, punctuation)
 * Excludes spaces, tabs, line breaks, and other whitespace characters
 * This matches frontend validation logic to prevent frontend/backend mismatches
 */
export function countVisibleCharacters(text: string | undefined | null): number {
  if (!text || typeof text !== 'string') {
    return 0
  }
  
  // Remove all whitespace characters (spaces, tabs, newlines, etc.)
  return text.replace(/\s/g, '').length
}

