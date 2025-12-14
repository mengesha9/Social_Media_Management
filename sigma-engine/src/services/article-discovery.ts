import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { z } from "zod"

export interface ArticleSource {
  url: string
  title: string
  summary: string
  domain: string
  publishedAt: string
  score?: number
}

interface ArticleDiscoveryConfig {
  searchTerms: string[]
  minHoursAgo: number
  maxHoursAgo: number
  limit?: number
}

/**
 * Calculate time range for article discovery
 */
function getTimeRange(minHours: number, maxHours: number): { from: string; to: string } {
  const now = new Date()
  const maxHoursAgo = new Date(now.getTime() - maxHours * 60 * 60 * 1000)
  const minHoursAgo = new Date(now.getTime() - minHours * 60 * 60 * 1000)

  return {
    from: maxHoursAgo.toISOString(),
    to: minHoursAgo.toISOString(),
  }
}

/**
 * Fetch articles from NewsAPI with time filtering
 */
async function fetchFromNewsAPI(
  searchTerms: string[],
  config: ArticleDiscoveryConfig,
): Promise<ArticleSource[]> {
  try {
    const apiKey = process.env.NEWSAPI_KEY
    if (!apiKey) {
      logger.warn("NewsAPI key not configured, skipping NewsAPI source")
      return []
    }

    const query = searchTerms.slice(0, 3).join(" OR ")
    const limit = Math.min(config.limit ? config.limit * 10 : 50, 50)

    const url = `https://newsapi.org/v2/everything?q=${encodeURIComponent(query)}&sortBy=publishedAt&pageSize=${limit}&language=en&apiKey=${apiKey}`

    const response = await fetch(url, {
      signal: AbortSignal.timeout(10000),
    })

    if (!response.ok) {
      logger.warn(`NewsAPI returned ${response.status}`)
      return []
    }

    const data = await response.json()

    if (!data.articles || data.articles.length === 0) {
      return []
    }

    return data.articles
      .filter((article: any) => {
        if (!article.url || !article.title || !article.publishedAt) return false
        const url = article.url.toLowerCase()
        return (
          !url.includes("reddit.com") &&
          !url.includes("twitter.com") &&
          !url.includes("x.com") &&
          !url.includes("linkedin.com") &&
          !url.includes("facebook.com")
        )
      })
      .map((article: any) => ({
        url: article.url,
        title: article.title,
        summary: article.description || article.title,
        domain: article.source?.name || new URL(article.url).hostname.replace("www.", ""),
        publishedAt: article.publishedAt,
        score: 100,
      }))
  } catch (error) {
    logger.error("Failed to fetch from NewsAPI", {
      error: error instanceof Error ? error.message : String(error),
    })
    return []
  }
}

/**
 * Filter articles by published date to ensure they're within the time window
 */
function filterByTimeWindow(
  articles: ArticleSource[],
  minHours: number,
  maxHours: number,
): ArticleSource[] {
  const now = new Date()
  const maxTime = now.getTime() - minHours * 60 * 60 * 1000
  const minTime = now.getTime() - maxHours * 60 * 60 * 1000

  const filtered = articles.filter((article) => {
    if (!article.publishedAt) return false
    const publishedTime = new Date(article.publishedAt).getTime()
    const hoursAgo = (now.getTime() - publishedTime) / (60 * 60 * 1000)
    const isWithinWindow = publishedTime >= minTime && publishedTime <= maxTime

    if (!isWithinWindow && articles.length <= 5) {
      logger.debug("Article filtered by time window", {
        title: article.title?.substring(0, 50),
        publishedAt: article.publishedAt,
        hoursAgo: hoursAgo.toFixed(2),
        minHours,
        maxHours,
        isWithinWindow: false,
      })
    }

    return isWithinWindow
  })

  return filtered
}

/**
 * Use AI to select most relevant articles based on search terms
 */
async function selectRelevantArticles(
  articles: ArticleSource[],
  searchTerms: string[],
  count: number = 5,
): Promise<ArticleSource[]> {
  if (articles.length === 0) return []
  if (articles.length <= count) return articles

  try {
    const articleTitles = articles
      .map((a, i) => `${i + 1}. ${a.title} (${a.domain}) - Published: ${a.publishedAt}`)
      .join("\n")

    const prompt = `You are helping select the most relevant articles based on these search terms: ${searchTerms.join(", ")}

Available articles:
${articleTitles}

Select the ${count} most relevant article numbers (1-${articles.length}) that best match the search terms.

Return ONLY a JSON array of ${count} numbers, ordered by relevance (most relevant first).`

    const selectionSchema = z.object({
      selections: z.array(z.number()).min(1).max(count),
    })

    type SelectionResponse = z.infer<typeof selectionSchema>

    const response = await callLLM<SelectionResponse>(prompt, {
      provider: "anthropic",
      apiKey: process.env.ANTHROPIC_API_KEY!,
      maxTokens: 500,
      zodSchema: selectionSchema,
      temperature: 0.3,
    })

    if (!response || !response.selections || response.selections.length === 0) {
      logger.warn("LLM did not return selections, using first articles")
      return articles.slice(0, count)
    }

    const selectedArticles = response.selections
      .map((num) => articles[num - 1])
      .filter((article): article is ArticleSource => article !== undefined)
      .slice(0, count)

    return selectedArticles.length > 0 ? selectedArticles : articles.slice(0, count)
  } catch (error) {
    logger.error("Failed to select relevant articles with AI", {
      error: error instanceof Error ? error.message : String(error),
    })
    return articles.slice(0, count)
  }
}

/**
 * Main article discovery function
 * Finds recent articles based on search terms
 */
export async function discoverArticles(
  searchTerms: string[],
  config: ArticleDiscoveryConfig,
): Promise<ArticleSource[]> {
  try {
    if (!searchTerms || searchTerms.length === 0) {
      logger.warn("No search terms provided for article discovery")
      return []
    }

    logger.info("Starting article discovery", {
      searchTerms,
      minHours: config.minHoursAgo,
      maxHours: config.maxHoursAgo,
    })

    const newsApiResults = await fetchFromNewsAPI(searchTerms, config)

    const timeFiltered = filterByTimeWindow(newsApiResults, config.minHoursAgo, config.maxHoursAgo)

    if (newsApiResults.length > 0 && timeFiltered.length === 0) {
      const sample = newsApiResults.slice(0, 3)
      const now = new Date()
      const sampleAges = sample.map((a) => {
        if (!a.publishedAt) return null
        const publishedTime = new Date(a.publishedAt).getTime()
        const hoursAgo = (now.getTime() - publishedTime) / (60 * 60 * 1000)
        return { title: a.title?.substring(0, 50), hoursAgo: hoursAgo.toFixed(2) }
      })
      logger.info("Sample article ages (why they were filtered)", {
        sampleAges,
        timeWindow: `${config.minHoursAgo}-${config.maxHoursAgo} hours`,
      })
    }

    logger.info("Fetched and filtered articles", {
      totalFetched: newsApiResults.length,
      timeFiltered: timeFiltered.length,
    })

    if (timeFiltered.length === 0) {
      logger.warn("No articles found within time window", {
        searchTerms,
        timeWindow: `${config.minHoursAgo}-${config.maxHoursAgo} hours`,
        totalFetched: newsApiResults.length,
      })
      return []
    }

    const selectedArticles = await selectRelevantArticles(
      timeFiltered,
      searchTerms,
      config.limit || 5,
    )

    logger.info("Article discovery completed", {
      searchTerms,
      selectedCount: selectedArticles.length,
      articles: selectedArticles.map((a) => ({ title: a.title, domain: a.domain })),
    })

    return selectedArticles
  } catch (error) {
    logger.error("Article discovery failed", {
      searchTerms,
      error: error instanceof Error ? error.message : String(error),
    })
    return []
  }
}
