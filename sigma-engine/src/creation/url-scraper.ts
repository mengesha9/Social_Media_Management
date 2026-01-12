import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { z } from "zod"

export type ScrapedUrlSummary = {
  url: string
  title: string
  summary: string
  keyTopics: string[]
  relevantKnowledge: string[]
}

const urlSummarySchema = z.object({
  summary: z.string().describe("A concise 2-3 sentence summary of what this website/page is about"),
  keyTopics: z.array(z.string()).describe("3-5 main topics or themes from the content"),
  relevantKnowledge: z
    .array(z.string())
    .describe(
      "2-4 knowledge statements the persona should know from this content (each as a complete sentence)",
    ),
})

/**
 * Scrape a URL using Jina Reader API and generate a summary with knowledge points
 */
export async function scrapeAndSummarizeUrl(url: string): Promise<ScrapedUrlSummary | null> {
  try {
    logger.info(`[URL Scraper] Starting to scrape: ${url}`)

    // Use Jina Reader to extract content from the URL
    const jinaUrl = `https://r.jina.ai/${url}`

    let response: Response
    try {
      response = await fetch(jinaUrl, {
        headers: {
          Accept: "application/json",
          "X-Return-Format": "markdown",
        },
        signal: AbortSignal.timeout(45000), // 45 second timeout
      })
    } catch (fetchError: unknown) {
      const error = fetchError as { name?: string; code?: string; message?: string }
      logger.error(`[URL Scraper] Fetch error for ${url}:`, {
        name: error.name,
        code: error.code,
        message: error.message,
      })

      if (error.name === "AbortError" || error.code === "UND_ERR_CONNECT_TIMEOUT") {
        logger.warn(`[URL Scraper] Timeout fetching ${url}`)
        return null
      }
      if (error.code === "ENOTFOUND" || error.code === "ECONNREFUSED") {
        logger.warn(`[URL Scraper] Could not connect to ${url}`)
        return null
      }
      return null
    }

    if (!response.ok) {
      logger.warn(`[URL Scraper] Failed to fetch ${url}: ${response.status} ${response.statusText}`)
      return null
    }

    const data = await response.json()
    const title = data.data?.title || data.title || "Untitled"
    const content = data.data?.content || data.content || ""

    if (!content || content.trim().length === 0) {
      logger.warn(`[URL Scraper] No content extracted from ${url}`)
      return null
    }

    // Limit content to 5000 characters for LLM processing
    const truncatedContent = content.length > 5000 ? content.substring(0, 5000) + "..." : content

    logger.info(
      `[URL Scraper] Successfully fetched content from ${url} (${truncatedContent.length} chars)`,
    )

    // Generate summary and knowledge points using LLM
    const prompt = `Analyze this website content and extract key information for an AI persona's knowledge base.

Website: ${title}
URL: ${url}

Content:
${truncatedContent}

Your task:
1. Provide a concise 2-3 sentence summary of what this website/page is about
2. Identify 3-5 main topics or themes
3. Extract 2-4 knowledge statements the persona should know from this content

Focus on:
- What the business/person does
- Their expertise areas
- Key value propositions
- Industry positioning
- Unique insights or perspectives

Format each knowledge statement as a complete sentence that can stand alone.`

    const llmResponse = await callLLM<z.infer<typeof urlSummarySchema>>(prompt, {
      apiKey: process.env.CEREBRAS_API_KEY!,
      provider: "cerebras",
      maxTokens: 1000,
      maxTimeout: 30000,
      zodSchema: urlSummarySchema,
      temperature: 0.5,
    })

    if (!llmResponse) {
      logger.warn(`[URL Scraper] LLM failed to generate summary for ${url}`)
      return null
    }

    logger.info(`[URL Scraper] Successfully generated summary for ${url}`)

    return {
      url,
      title,
      summary: llmResponse.summary,
      keyTopics: llmResponse.keyTopics,
      relevantKnowledge: llmResponse.relevantKnowledge,
    }
  } catch (error) {
    logger.error(`[URL Scraper] Error scraping ${url}:`, error)
    return null
  }
}

/**
 * Scrape multiple URLs in parallel with concurrency limit
 */
export async function scrapeMultipleUrls(
  urls: string[],
  concurrencyLimit: number = 3,
): Promise<ScrapedUrlSummary[]> {
  const results: ScrapedUrlSummary[] = []

  logger.info(
    `[URL Scraper] Scraping ${urls.length} URLs with concurrency limit ${concurrencyLimit}`,
  )

  // Process URLs in batches to avoid overwhelming the scraping service
  for (let i = 0; i < urls.length; i += concurrencyLimit) {
    const batch = urls.slice(i, i + concurrencyLimit)
    const batchResults = await Promise.all(batch.map((url) => scrapeAndSummarizeUrl(url)))

    // Filter out null results (failed scrapes)
    const validResults = batchResults.filter(
      (result): result is ScrapedUrlSummary => result !== null,
    )
    results.push(...validResults)

    logger.info(
      `[URL Scraper] Batch ${Math.floor(i / concurrencyLimit) + 1} complete: ${validResults.length}/${batch.length} successful`,
    )
  }

  logger.info(
    `[URL Scraper] Total results: ${results.length}/${urls.length} URLs scraped successfully`,
  )

  return results
}
