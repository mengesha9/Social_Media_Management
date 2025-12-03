import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { z } from "zod"
import { ANTHROPIC_KEY } from "../index"

// Custom error classes for specific error scenarios
export class RewriteServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public errorType: string,
    public userMessage: string,
  ) {
    super(message)
    this.name = "RewriteServiceError"
  }
}

class TimeoutError extends RewriteServiceError {
  constructor() {
    super(
      "LLM call timeout",
      504,
      "Request timeout",
      "The text rewriting request took too long. Please try with shorter text.",
    )
  }
}

class RateLimitError extends RewriteServiceError {
  constructor() {
    super(
      "Rate limit exceeded",
      429,
      "Rate limit exceeded",
      "Too many requests. Please try again later.",
    )
  }
}

class InvalidResponseError extends RewriteServiceError {
  constructor(details?: string) {
    super(
      `Invalid response from LLM: ${details || "unknown"}`,
      500,
      "Invalid response",
      "The service returned an invalid response. Please try again.",
    )
  }
}

export class RewriteService {
  // schema for the response
  schema = z.object({
    rewrittenText: z.string().describe("The rewritten text"),
  })

  async rewriteText(
    selectedText: string,
    fullText: string,
    context: string,
    customPrompt?: string,
  ): Promise<string> {
    try {
      // Input validation
      if (!selectedText || !fullText) {
        logger.error("RewriteService: Missing required inputs", {
          hasSelectedText: !!selectedText,
          hasFullText: !!fullText,
        })
        throw new RewriteServiceError(
          "Missing required inputs",
          400,
          "Invalid input",
          "Required text fields are missing",
        )
      }

      // Sanitize inputs by trimming
      const sanitizedSelectedText = selectedText.trim()
      const sanitizedFullText = fullText.trim()
      const sanitizedContext = context?.trim() || ""
      const sanitizedCustomPrompt = customPrompt?.trim() || ""

      if (sanitizedSelectedText.length === 0 || sanitizedFullText.length === 0) {
        logger.error("RewriteService: Empty text after sanitization")
        throw new RewriteServiceError(
          "Empty text after sanitization",
          400,
          "Invalid input",
          "Text cannot be empty",
        )
      }

      logger.info("RewriteService: Processing rewrite request", {
        selectedTextLength: sanitizedSelectedText.length,
        fullTextLength: sanitizedFullText.length,
        hasContext: !!sanitizedContext,
        hasCustomPrompt: !!sanitizedCustomPrompt,
      })

      // Build the prompt based on whether custom prompt is provided
      const prompt = sanitizedCustomPrompt
        ? `
        You are a helpful assistant that rewrites social media posts.
        
        The user has highlighted this specific section they want improved:
        "${sanitizedSelectedText}"
        
        Here is the complete post:
        "${sanitizedFullText}"
        
        ${sanitizedContext ? `Context: ${sanitizedContext}` : ""}
        
        The user has provided specific instructions for how to rewrite this:
        "${sanitizedCustomPrompt}"
        
        Your task:
        1. Rewrite the ENTIRE post
        2. Follow the user's specific instructions: ${sanitizedCustomPrompt}
        3. Specifically improve the highlighted section according to the instructions
        4. Keep the rest of the post intact or minimally adjusted to ensure good flow
        5. Maintain consistency with the user's requested changes
        6. Return ONLY the complete rewritten post, nothing else
        
        Return the full rewritten post:
      `
        : `
        You are a helpful assistant that rewrites social media posts to be more engaging.
        
        The user has highlighted this specific section they want improved:
        "${sanitizedSelectedText}"
        
        Here is the complete post:
        "${sanitizedFullText}"
        
        ${sanitizedContext ? `Context: ${sanitizedContext}` : ""}
        
        Your task:
        1. Rewrite the ENTIRE post
        2. Specifically improve the highlighted section to be more engaging and impactful
        3. Keep the rest of the post intact or minimally adjusted to ensure good flow
        4. Maintain the overall tone and style of the post
        5. Return ONLY the complete rewritten post, nothing else
        
        Return the full rewritten post:
      `

      // Set a timeout for the LLM call (30 seconds)
      const TIMEOUT_MS = 30000
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new TimeoutError()), TIMEOUT_MS)
      })

      const llmPromise = callLLM(prompt, {
        provider: "anthropic",
        modelSize: "medium",
        apiKey: ANTHROPIC_KEY,
        zodSchema: this.schema,
        maxTimeout: TIMEOUT_MS,
      }) as Promise<z.infer<typeof this.schema>>

      // Race between the LLM call and timeout
      const response = await Promise.race([llmPromise, timeoutPromise])

      if (!response || typeof response !== "object" || !response.rewrittenText) {
        logger.error("RewriteService: Invalid response structure", {
          hasResponse: !!response,
          responseType: typeof response,
          hasRewrittenText: !!(response as any)?.rewrittenText,
        })
        throw new InvalidResponseError("Response missing rewrittenText field")
      }

      // Validate the rewritten text is not empty
      const rewrittenText = response.rewrittenText.trim()
      if (rewrittenText.length === 0) {
        logger.error("RewriteService: Empty rewritten text in response")
        throw new InvalidResponseError("Empty rewritten text")
      }

      logger.info("RewriteService: Successfully generated rewritten post", {
        originalPostLength: sanitizedFullText.length,
        selectedTextLength: sanitizedSelectedText.length,
        rewrittenPostLength: rewrittenText.length,
      })

      return rewrittenText
    } catch (error) {
      // If it's already a RewriteServiceError, re-throw it
      if (error instanceof RewriteServiceError) {
        throw error
      }

      // Handle other known error types
      if (error instanceof Error) {
        logger.error("RewriteService: Error during text rewriting", {
          errorMessage: error.message,
          errorName: error.name,
          errorStack: error.stack,
        })

        // Check for specific error patterns
        if (error.message.toLowerCase().includes("timeout")) {
          throw new TimeoutError()
        }

        if (
          error.message.toLowerCase().includes("rate limit") ||
          error.message.toLowerCase().includes("rate_limit") ||
          error.message.toLowerCase().includes("too many requests")
        ) {
          throw new RateLimitError()
        }

        // Generic service error
        throw new RewriteServiceError(
          error.message,
          500,
          "Internal server error",
          "An unexpected error occurred while rewriting the text",
        )
      }

      // Unknown error type
      logger.error("RewriteService: Unknown error during text rewriting", {
        error: String(error),
      })
      throw new RewriteServiceError(
        "Unknown error",
        500,
        "Internal server error",
        "An unexpected error occurred",
      )
    }
  }
}
