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
  subredditIndustry?: string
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
 * Map industries to relevant RSS feeds with direct URLs
 */
const INDUSTRY_RSS_FEEDS: Record<string, string[]> = {
  health: [
    "https://rss.nytimes.com/services/xml/rss/nyt/Health.xml",
    "https://feeds.bbci.co.uk/news/health/rss.xml",
    "https://www.sciencedaily.com/rss/health_medicine.xml",
  ],
  technology: [
    "https://feeds.arstechnica.com/arstechnica/index",
    "https://www.theverge.com/rss/index.xml",
    "https://techcrunch.com/feed/",
  ],
  business: [
    "https://feeds.bloomberg.com/markets/news.rss",
    "https://feeds.reuters.com/reuters/businessNews",
    "https://rss.nytimes.com/services/xml/rss/nyt/Business.xml",
  ],
  finance: [
    "https://feeds.reuters.com/reuters/businessNews",
    "https://www.ft.com/?format=rss",
    "https://rss.nytimes.com/services/xml/rss/nyt/Economy.xml",
  ],
  science: [
    "https://www.sciencedaily.com/rss/all.xml",
    "https://feeds.nature.com/nature/rss/current",
    "https://rss.nytimes.com/services/xml/rss/nyt/Science.xml",
  ],
}

/**
 * Simple RSS content source - uses direct URL RSS feeds
 * Strategy: Industry-matched feeds with clean URLs, let AI filter
 */
async function fetchFromRSS(
  subredditIndustry: string,
  limit: number = 15
): Promise<ContentSource[]> {
  try {
    // Determine which feed category to use based on industry
    const industryKey = subredditIndustry.toLowerCase()
    let feedUrls: string[] = []
    
    if (industryKey.includes("health") || industryKey.includes("wellness") || industryKey.includes("medical")) {
      feedUrls = INDUSTRY_RSS_FEEDS.health
    } else if (industryKey.includes("tech") || industryKey.includes("software") || industryKey.includes("programming")) {
      feedUrls = INDUSTRY_RSS_FEEDS.technology
    } else if (industryKey.includes("business") || industryKey.includes("entrepreneur")) {
      feedUrls = INDUSTRY_RSS_FEEDS.business
    } else if (industryKey.includes("finance") || industryKey.includes("invest") || industryKey.includes("trading")) {
      feedUrls = INDUSTRY_RSS_FEEDS.finance
    } else if (industryKey.includes("science")) {
      feedUrls = INDUSTRY_RSS_FEEDS.science
    } else {
      // Default to health feeds as general fallback
      feedUrls = INDUSTRY_RSS_FEEDS.health
    }
    
    logger.info("Fetching RSS content from industry-matched feeds", {
      industry: subredditIndustry,
      feedCount: feedUrls.length,
    })

    // Try feeds in order until we get results
    for (const feedUrl of feedUrls) {
      try {
        const response = await fetch(feedUrl, {
          signal: AbortSignal.timeout(5000),
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'application/rss+xml, application/xml, text/xml, */*',
          },
        })

        if (!response.ok) {
          logger.warn(`RSS feed returned ${response.status}`, { feedUrl })
          continue
        }

        const xmlText = await response.text()
        const items: ContentSource[] = []
        
        // Parse RSS feed items
        const itemMatches = Array.from(xmlText.matchAll(/<item>([\s\S]*?)<\/item>/g))
        
        for (const match of itemMatches) {
          const itemXml = match[1]
          
          const title = itemXml.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/)?.[1] ||
                        itemXml.match(/<title>(.*?)<\/title>/)?.[1]
          
          const url = itemXml.match(/<link><!\[CDATA\[(.*?)\]\]><\/link>/)?.[1] ||
                      itemXml.match(/<link>(.*?)<\/link>/)?.[1] ||
                      itemXml.match(/<guid[^>]*>(https?:\/\/[^<]+)<\/guid>/)?.[1]
          
          const pubDate = itemXml.match(/<pubDate>(.*?)<\/pubDate>/)?.[1]
          
          const description = itemXml.match(/<description><!\[CDATA\[(.*?)\]\]><\/description>/)?.[1] ||
                             itemXml.match(/<description>(.*?)<\/description>/)?.[1]
          
          if (title && url) {
            // Filter out Reddit
            if (url.toLowerCase().includes("reddit.com") || url.toLowerCase().includes("redd.it")) {
              continue
            }
            
            try {
              const domain = new URL(url).hostname.replace(/^www\./, "")
              items.push({
                url,
                title: title.trim(),
                summary: description || title,
                score: 75,
                domain,
                publishedAt: pubDate,
              })
            } catch {
              continue
            }
          }
          
          if (items.length >= limit) break
        }

        if (items.length > 0) {
          logger.info("Fetched RSS content with direct URLs", {
            source: feedUrl,
            count: items.length,
          })
          return items
        }
      } catch (error) {
        logger.warn("Failed to fetch from RSS feed", {
          feedUrl,
          error: error instanceof Error ? error.message : String(error),
        })
        continue
      }
    }

    // If all primary feeds failed, try generic fallback
    logger.warn("All industry feeds failed, trying generic fallback")
    return await fetchFromGenericRSS(limit)
  } catch (error) {
    logger.error("Failed to fetch from RSS", {
      error: error instanceof Error ? error.message : String(error),
    })
    return await fetchFromGenericRSS(limit)
  }
}

/**
 * Fallback to generic health/news RSS feeds
 * Uses multiple sources for reliability
 */
async function fetchFromGenericRSS(limit: number = 15): Promise<ContentSource[]> {
  // Try multiple fallback sources
  const sources = [
    "https://rss.nytimes.com/services/xml/rss/nyt/Health.xml",
    "https://feeds.bbci.co.uk/news/health/rss.xml",
    "https://www.sciencedaily.com/rss/health_medicine.xml",
  ]
  
  for (const feedUrl of sources) {
    try {
      const response = await fetch(feedUrl, {
        signal: AbortSignal.timeout(5000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/rss+xml, application/xml, text/xml',
        },
      })

      if (!response.ok) {
        continue
      }

      const xmlText = await response.text()
      const items: ContentSource[] = []
      const itemMatches = xmlText.matchAll(/<item>([\s\S]*?)<\/item>/g)
      
      for (const match of itemMatches) {
        const itemXml = match[1]
        const title = itemXml.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/)?.[1] ||
                      itemXml.match(/<title>(.*?)<\/title>/)?.[1]
        const url = itemXml.match(/<link>(.*?)<\/link>/)?.[1] ||
                    itemXml.match(/<guid[^>]*>(.*?)<\/guid>/)?.[1]
        const pubDate = itemXml.match(/<pubDate>(.*?)<\/pubDate>/)?.[1]
        const description = itemXml.match(/<description><!\[CDATA\[(.*?)\]\]><\/description>/)?.[1] ||
                           itemXml.match(/<description>(.*?)<\/description>/)?.[1]
        
        if (title && url && !url.includes("reddit")) {
          try {
            const domain = new URL(url).hostname.replace(/^www\./, "")
            items.push({
              url,
              title,
              summary: description || title,
              score: 60,
              domain,
              publishedAt: pubDate,
            })
          } catch {
            continue
          }
        }
        
        if (items.length >= limit) break
      }

      if (items.length > 0) {
        logger.info("Fetched fallback RSS content", {
          source: feedUrl,
          count: items.length,
        })
        return items
      }
    } catch (error) {
      logger.warn("Failed to fetch from fallback source", {
        source: feedUrl,
        error: error instanceof Error ? error.message : String(error),
      })
      continue
    }
  }

  logger.error("All fallback RSS sources failed")
  return []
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
${persona.industry ? `Agent's Industry: ${persona.industry}` : ""}
${persona.background ? `Background: ${persona.background}` : ""}

Target subreddit: r/${subreddit}
${persona.subredditIndustry ? `Subreddit Focus: ${persona.subredditIndustry}` : ""}

Available articles:
${sourceTitles}

CRITICAL SELECTION CRITERIA:
1. The article MUST be highly relevant to BOTH the agent's industry/expertise AND the subreddit's focus area
2. Prioritize articles that bridge the agent's expertise with the subreddit's topic
3. Avoid generic tech articles unless the subreddit is specifically tech-focused
4. Ensure the article provides genuine value to r/${subreddit} community members
5. The article should match the agent's professional voice and perspective

Select the ${count} most relevant article numbers (1-${sources.length}) that best match BOTH the agent's profile AND the subreddit's focus.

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
    // Build simple keywords for NewsAPI (only used if API key is configured)
    // RSS uses subredditIndustry directly for simplicity
    const keywords = [
      persona.subredditIndustry,
      persona.industry,
      ...persona.topics.slice(0, 2)
    ].filter((k): k is string => Boolean(k)).slice(0, 5)

    logger.info("Starting content discovery", {
      agentId,
      subreddit,
      agentIndustry: persona.industry,
      subredditIndustry: persona.subredditIndustry,
      usedLinksCount: usedLinks.length,
    })

    // Fetch from multiple sources in parallel
    // Only use HackerNews if subreddit is tech-focused
    const isTechSubreddit = persona.subredditIndustry?.toLowerCase().includes("tech") || 
                            persona.subredditIndustry?.toLowerCase().includes("software") ||
                            persona.subredditIndustry?.toLowerCase().includes("programming")
    
    const [newsApiResults, hackerNewsResults, rssResults] = await Promise.all([
      fetchFromNewsAPI(keywords, 20), // Fetch more to account for filtering (only if API key configured)
      isTechSubreddit ? fetchFromHackerNews(20) : Promise.resolve([]),
      fetchFromRSS(persona.subredditIndustry || "news", 15), // Simple RSS with industry focus
    ])

    // Combine and deduplicate by URL
    const allSources = [...newsApiResults, ...hackerNewsResults, ...rssResults]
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
      rssCount: rssResults.length,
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
