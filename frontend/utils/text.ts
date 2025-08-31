/**
 * Decode HTML entities in text content
 * Converts HTML entities like &lt; &gt; &amp; &quot; &#39; back to their original characters
 */
export function decodeHtmlEntities(text: string): string {
  if (!text || typeof text !== 'string') {
    return text || ''
  }

  // Create a temporary DOM element to leverage the browser's built-in HTML entity decoding
  const textArea = document.createElement('textarea')
  textArea.innerHTML = text
  return textArea.value
}

/**
 * Safely process text content by decoding HTML entities
 * This ensures that symbols like < > & " ' are displayed correctly
 * Handles undefined/null values gracefully
 */
export function processTextContent(text: string | undefined | null): string {
  return decodeHtmlEntities(text || '')
}