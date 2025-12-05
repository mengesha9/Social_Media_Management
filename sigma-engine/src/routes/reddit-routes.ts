import { charactersTable, db, eq, onboardingTable } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { Request, Response, Router } from "express"
import { z } from "zod"

const router = Router()

/**
 * Generate personalized subreddit suggestions for a Reddit agent
 * Based on their persona, background, and expertise
 */
router.post("/generate-subreddit-suggestions", async (req: Request, res: Response) => {
  try {
    const { agentId } = req.body

    if (!agentId) {
      return res.status(400).json({ error: "Missing agentId" })
    }

    // Get onboarding data
    const onboarding = await db.query.onboardingTable.findFirst({
      where: eq(onboardingTable.agentId, agentId),
    })

    if (!onboarding) {
      return res.status(404).json({ error: "Onboarding not found" })
    }

    // Get character if it exists (for refined suggestions)
    let characterData: any = null
    if (onboarding.characterId) {
      const character = await db.query.charactersTable.findFirst({
        where: eq(charactersTable.id, onboarding.characterId),
      })
      if (character) {
        characterData = character as any
      }
    }

    // Build context from available data
    const bioText = characterData?.bio
      ? Array.isArray(characterData.bio)
        ? characterData.bio.join(" ")
        : characterData.bio
      : ""
    const topicsText = characterData?.topics?.join(", ") || ""
    const knowledgeText = characterData?.knowledge?.join(", ") || ""
    const background = onboarding.background || ""
    const industry = onboarding.industry || ""
    const shortDescription = onboarding.shortDescription || ""

    const prompt = `You are helping suggest relevant subreddits for a Reddit agent based on their persona and expertise.

<agent_persona>
Name: ${onboarding.name}
Industry: ${industry}
Background: ${background}
Description: ${shortDescription}
${bioText ? `Bio: ${bioText}` : ""}
${topicsText ? `Topics of Interest: ${topicsText}` : ""}
${knowledgeText ? `Knowledge Areas: ${knowledgeText}` : ""}
</agent_persona>

Based on this persona, suggest 12-15 highly relevant subreddits where this agent would:
1. Have genuine expertise to contribute
2. Find an engaged audience
3. Fit naturally into the community

CRITICAL RULES:
- Choose active, established subreddits (avoid niche or dead communities)
- Mix broader communities (100k+ members) with specialized ones (10k-100k members)
- Include diverse options across different aspects of their expertise
- Ensure subreddits match the agent's knowledge and voice
- Avoid controversial or polarizing communities
- Return subreddit names WITHOUT the "r/" prefix
- Order by relevance (most relevant first)

Return ONLY the subreddit names as a JSON array.`

    const subredditSchema = z.object({
      subreddits: z.array(z.string()).min(10).max(15),
    })

    const response = await callLLM<z.infer<typeof subredditSchema>>(prompt, {
      apiKey: process.env.ANTHROPIC_API_KEY!,
      provider: "anthropic",
      modelSize: "medium",
      maxTokens: 500,
      temperature: 0.7,
      zodSchema: subredditSchema,
    })

    if (!response || !response.subreddits || response.subreddits.length === 0) {
      logger.warn("Failed to generate subreddit suggestions", { agentId })
      return res.status(200).json({
        subreddits: [
          "AskReddit",
          "technology",
          "programming",
          "entrepreneur",
          "business",
          "productivity",
        ],
      })
    }

    logger.info("Generated personalized subreddit suggestions", {
      agentId,
      count: response.subreddits.length,
    })

    return res.status(200).json({ subreddits: response.subreddits })
  } catch (error) {
    logger.error("Failed to generate subreddit suggestions", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    return res.status(500).json({ error: "Failed to generate suggestions" })
  }
})

/**
 * Generate a personable Reddit post title from an article URL
 * Creates casual, conversational titles that fit Reddit culture
 */
router.post("/generate-post-title", async (req: Request, res: Response) => {
  try {
    const { url, subreddit } = req.body

    if (!url || !subreddit) {
      return res.status(400).json({ error: "Missing url or subreddit" })
    }

    // Fetch article to extract title and description
    let articleTitle = ""
    let articleDescription = ""

    try {
      const articleResponse = await fetch(url, {
        signal: AbortSignal.timeout(10000), // Increased timeout to 10 seconds
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
          "Accept-Encoding": "gzip, deflate, br",
          "Cache-Control": "no-cache",
          Pragma: "no-cache",
        },
      })

      if (articleResponse.ok) {
        const html = await articleResponse.text()

        logger.debug("Successfully fetched article HTML", {
          url,
          htmlLength: html.length,
          statusCode: articleResponse.status,
        })

        // Extract title from HTML (try multiple methods)
        // Method 1: Standard <title> tag
        let titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
        if (titleMatch) {
          articleTitle = titleMatch[1].replace(/\s+/g, " ").trim()
        }

        // Method 2: og:title meta tag (often cleaner)
        if (!articleTitle) {
          const ogTitleMatch = html.match(
            /<meta\s+(?:property|name)=["']og:title["']\s+content=["']([^"']+)["']/i,
          )
          if (ogTitleMatch) {
            articleTitle = ogTitleMatch[1].replace(/\s+/g, " ").trim()
          }
        }

        // Try to extract meta description for context
        const descMatch = html.match(
          /<meta\s+(?:name|property)=["'](?:description|og:description)["']\s+content=["']([^"']+)["']/i,
        )
        if (descMatch) {
          articleDescription = descMatch[1].replace(/\s+/g, " ").trim()
        }

        logger.info("Extracted article metadata", {
          url,
          hasTitle: !!articleTitle,
          hasDescription: !!articleDescription,
          titleLength: articleTitle.length,
        })
      } else {
        logger.warn("Article fetch returned non-OK status", {
          url,
          status: articleResponse.status,
          statusText: articleResponse.statusText,
        })
      }
    } catch (error) {
      logger.warn("Failed to fetch article for title extraction", {
        url,
        error: error instanceof Error ? error.message : String(error),
        errorType: error instanceof Error ? error.constructor.name : typeof error,
      })
    }

    // Fallback if no title extracted
    if (!articleTitle) {
      return res.status(200).json({
        title: "Interesting article worth checking out",
      })
    }

    // Clean up article title for context
    let cleanTitle = articleTitle.trim()
    cleanTitle = cleanTitle.replace(/\s*[-|]\s*([A-Z][a-zA-Z\s]+)$/g, "")
    cleanTitle = cleanTitle.replace(/^(Article|Post|Blog):\s*/i, "")
    cleanTitle = cleanTitle.replace(/\s+/g, " ").trim()

    // Generate personable Reddit title using LLM
    const prompt = `Create a casual, personable Reddit post title for r/${subreddit}.

Article title: "${cleanTitle}"

Requirements:
- Keep it conversational and natural (like sharing something you discovered)
- Frame it as if you just read/found this article and are sharing it
- Use language that implies reaction or discovery, not authorship
- Keep it concise (under 100 characters is ideal)
- Don't be clickbaity or use excessive punctuation
- Sound authentic, not formulaic

Examples of good casual styles:
"This breakdown of X really clicked for me"
"Interesting perspective on Y"  
"Never thought about Z this way before"
"Good read on the state of X"
"Found this deep dive into Y pretty insightful"
"This piece on Z made me rethink things"

Generate ONE natural, conversational title that sounds like you're sharing something you read. Return ONLY the title, no quotes or extra text.`

    const titleSchema = z.object({
      title: z.string().min(10).max(200),
    })

    const response = await callLLM<z.infer<typeof titleSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "small",
      maxTokens: 60,
      temperature: 0.8,
      apiKey: process.env.ANTHROPIC_API_KEY!,
      zodSchema: titleSchema,
    })

    if (response?.title) {
      logger.info("Generated personable Reddit title", {
        originalTitle: articleTitle,
        redditTitle: response.title,
        subreddit,
      })
      return res.status(200).json({ title: response.title.trim() })
    } else {
      logger.warn("LLM did not return title, using cleaned article title", { url })
      return res.status(200).json({ title: cleanTitle.substring(0, 250) })
    }
  } catch (error) {
    logger.error("Failed to generate post title", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    return res.status(500).json({ error: "Failed to generate title" })
  }
})

export default router
