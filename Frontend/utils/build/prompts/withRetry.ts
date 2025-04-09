export const withRetry = async <T>(
  operation: () => Promise<T>,
  maxAttempts: number = 3,
  onError?: (error: Error, attempt: number) => void
): Promise<T> => {
  let lastError: Error | null = null

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation()
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))

      if (onError) {
        onError(lastError, attempt)
      }

      // If this was the last attempt, throw the error
      if (attempt === maxAttempts) {
        throw new Error(
          `Failed after ${maxAttempts} attempts. Last error: ${lastError.message}`
        )
      }

      // Wait a bit before retrying (exponential backoff)
      await new Promise((resolve) =>
        setTimeout(resolve, Math.pow(2, attempt) * 100)
      )
    }
  }

  // This should never be reached due to the throw above, but TypeScript needs it
  throw new Error("Unexpected end of retry loop")
}
