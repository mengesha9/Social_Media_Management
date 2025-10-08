import logger from "@squib/logger"
import callLLM from "@squib/llm"
import { z } from "zod"

/**
 * Multi-source content discovery service for Reddit
 * Aggregates content from multiple APIs based on user persona and interests
 */

export interface ContentSource {
  url: string
  title: string
  summary: string
  score: number
  domain: string
  publishedAt?: string
}

interface PersonaContext {
  bio: string
  knowledge: string[]
  topics: string[]
  industry?: string
  background?: string
}

/**
 * NewsAPI.org - Free tier available, good for general news
 * Rate limit: 100 requests/day on free tier, 1000/day on paid
 */
async function fetchFromNewsAPI(
  keywords: string[],
  limit: number = 10
): Promise<ContentSource[]> {
  try {
    const apiKey = process.env.NEWSAPI_KEY
    if (!apiKey) {
      logger.warn("NewsAPI key not configured, skipping NewsAPI source")
      return []
    }

    // Build query from keywords
    const query = keywords.slice(0, 3).join(" OR ")
    const url = `https://newsapi.org/v2/everything?q=${encodeURIComponent(query)}&sortBy=publishedAt&pageSize=${limit}&language=en&apiKey=${apiKey}`

    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
    })

    if (!response.ok) {
      throw new Error(`NewsAPI returned ${response.status}`)
    }

    const data = await response.json()

    if (!data.articles || data.articles.length === 0) {
      return []
    }

    return data.articles
      .filter((article: any) => {
        if (!article.url || !article.title) return false
        const url = article.url.toLowerCase()
        // Strictly exclude Reddit and other social media aggregators
        return !url.includes("reddit.com") && 
               !url.includes("reddit.") &&
               !url.includes("/r/") &&
               !url.includes("redd.it")
      })
      .map((article: any) => ({
        url: article.url,
        title: article.title,
        summary: article.description || article.title,
        score: 100, // NewsAPI doesn't provide engagement scores
        domain: article.source?.name || new URL(article.url).hostname.replace("www.", ""),
        publishedAt: article.publishedAt,
      }))
  } catch (error) {
    logger.error("Failed to fetch from NewsAPI", {
      error: error instanceof Error ? error.message : String(error),
    })
    return []
  }
}

/**
 * Hacker News - Free, tech-focused content
 * Good for developer/tech personas
 */
async function fetchFromHackerNews(limit: number = 20): Promise<ContentSource[]> {
  try {
    const response = await fetch("https://hacker-news.firebaseio.com/v0/topstories.json", {
      signal: AbortSignal.timeout(5000),
    })

    if (!response.ok) {
      throw new Error(`HN API returned ${response.status}`)
    }

    const storyIds = (await response.json()) as number[]

    // Fetch details for top stories
    const storyPromises = storyIds.slice(0, limit).map(async (id) => {
      try {
        const storyRes = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, {
          signal: AbortSignal.timeout(3000),
        })
        if (!storyRes.ok) return null
        return await storyRes.json()
      } catch {
        return null
      }
    })

    const stories = (await Promise.all(storyPromises)).filter(
      (s): s is any => {
        if (!s || !s.url) return false
        const url = s.url.toLowerCase()
        // Strictly exclude Reddit URLs and require minimum engagement
        return !url.includes("reddit.com") && 
               !url.includes("reddit.") &&
               !url.includes("/r/") &&
               !url.includes("redd.it") &&
               s.score > 20
      }
    )

    return stories.map((story) => ({
      url: story.url,
      title: story.title,
      summary: `${story.score} points • ${story.descendants || 0} comments`,
      score: story.score,
      domain: new URL(story.url).hostname.replace("www.", ""),
      publishedAt: new Date(story.time * 1000).toISOString(),
    }))
  } catch (error) {
    logger.error("Failed to fetch from Hacker News", {
      error: error instanceof Error ? error.message : String(error),
    })
    return []
  }
}

/**
 * Validate URLs to ensure they're accessible
 */
async function validateUrls(sources: ContentSource[]): Promise<ContentSource[]> {
  const validationPromises = sources.map(async (source) => {
    try {
      const response = await fetch(source.url, {
        method: "HEAD",
        signal: AbortSignal.timeout(3000),
      })
      return response.ok ? source : null
    } catch {
      return null
    }
  })

  const results = await Promise.all(validationPromises)
  return results.filter((s): s is ContentSource => s !== null)
}

/**
 * Use AI to select most relevant content based on persona
 */
async function selectRelevantContent(
  sources: ContentSource[],
  persona: PersonaContext,
  subreddit: string,
  count: number = 5,
  agentId: string,
  userId?: string
): Promise<ContentSource[]> {
  try {
    const sourceTitles = sources.map((s, i) => `${i + 1}. ${s.title} (${s.domain})`).join("\n")

    const prompt = `You are helping select the most relevant articles for an agent with this profile:

Bio: ${persona.bio}
Areas of expertise: ${persona.knowledge.join(", ")}
Topics of interest: ${persona.topics.join(", ")}
${persona.industry ? `Industry: ${persona.industry}` : ""}
${persona.background ? `Background: ${persona.background}` : ""}

Available articles:
${sourceTitles}

Target subreddit: r/${subreddit}

Select the ${count} most relevant article numbers (1-${sources.length}) that:
1. Match the agent's expertise and interests
2. Would provide value to r/${subreddit} community
3. Are timely and high-quality
4. Fit the agent's voice and perspective

Return ONLY a JSON array of ${count} numbers, ordered by relevance (most relevant first).`

    const selectionSchema = z.object({
      selections: z.array(z.number()).min(1).max(count),
    })
    
    type SelectionResponse = z.infer<typeof selectionSchema>
    
    const response = await callLLM<SelectionResponse>(prompt, {
      provider: "anthropic",
      modelSize: "small",
      maxTokens: 100,
      temperature: 0.3,
      apiKey: process.env.ANTHROPIC_API_KEY || "",
      zodSchema: selectionSchema,
      tracking: {
        agentId,
        userId,
        tags: ["sigma-engine", "channel:reddit", "operation:content-selection"],
      },
    })

    if (!response || !response.selections || response.selections.length === 0) {
      logger.warn("AI content selection failed, using top sources")
      return sources.slice(0, count)
    }

    const selected = response.selections
      .map((num: number) => sources[num - 1])
      .filter((s: ContentSource | undefined) => s !== undefined)
      .slice(0, count)

    logger.info("AI selected relevant content", {
      agentId,
      selectedCount: selected.length,
      aiPersonalized: true,
    })

    return selected
  } catch (error) {
    logger.error("Failed to use AI for content selection", {
      agentId,
      error: error instanceof Error ? error.message : String(error),
    })
    // Fallback to top sources by score
    return sources.sort((a, b) => b.score - a.score).slice(0, count)
  }
}

/**
 * Main content discovery function
 * Aggregates from multiple sources and uses AI to select best matches
 * Filters out recently used links to ensure fresh content
 */
export async function discoverContent(
  persona: PersonaContext,
  subreddit: string,
  agentId: string,
  userId?: string,
  requestedCount: number = 5,
  usedLinks: string[] = []
): Promise<ContentSource[]> {
  try {
    // Extract keywords from persona for NewsAPI
    const keywords = [...persona.knowledge, ...persona.topics].slice(0, 5)

    logger.info("Starting content discovery", {
      agentId,
      subreddit,
      keywords: keywords.join(", "),
      usedLinksCount: usedLinks.length,
    })

    // Fetch from multiple sources in parallel
    const [newsApiResults, hackerNewsResults] = await Promise.all([
      fetchFromNewsAPI(keywords, 20), // Fetch more to account for filtering
      fetchFromHackerNews(20),
    ])

    // Combine and deduplicate by URL
    const allSources = [...newsApiResults, ...hackerNewsResults]
    const uniqueSources = Array.from(
      new Map(allSources.map((source) => [source.url, source])).values()
    )

    // Filter out used links
    const usedLinkSet = new Set(usedLinks)
    const freshSources = uniqueSources.filter(source => !usedLinkSet.has(source.url))

    logger.info("Aggregated and filtered content sources", {
      agentId,
      newsApiCount: newsApiResults.length,
      hackerNewsCount: hackerNewsResults.length,
      totalUnique: uniqueSources.length,
      filteredUsedLinks: uniqueSources.length - freshSources.length,
      freshSources: freshSources.length,
    })

    if (freshSources.length === 0) {
      logger.warn("No fresh content sources found after filtering", { agentId, subreddit })
      return []
    }

    // Validate URLs (check accessibility)
    const validSources = await validateUrls(freshSources)

    logger.info("Validated content URLs", {
      agentId,
      totalSources: freshSources.length,
      validSources: validSources.length,
      invalidSources: freshSources.length - validSources.length,
    })

    if (validSources.length === 0) {
      logger.warn("No valid accessible URLs found", { agentId, subreddit })
      return []
    }

    // Use AI to select most relevant content
    const selectedContent = await selectRelevantContent(
      validSources,
      persona,
      subreddit,
      requestedCount,
      agentId,
      userId
    )

    logger.info("Content discovery completed", {
      agentId,
      subreddit,
      selectedCount: selectedContent.length,
      sources: selectedContent.map((s) => s.domain).join(", "),
    })

    return selectedContent
  } catch (error) {
    logger.error("Content discovery failed", {
      agentId,
      subreddit,
      error: error instanceof Error ? error.message : String(error),
    })
    return []
  }
}
