import { InferSelectModel, tweetDumpTable } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { ScrapeResult } from "./twitter-fetch"

type DatabaseTweet = InferSelectModel<typeof tweetDumpTable>

export interface FilteredScrapeResult extends ScrapeResult {
  filteredTweets: DatabaseTweet[]
}

export async function filterScrapedTweets(
  scrapeResults: ScrapeResult[],
): Promise<FilteredScrapeResult[]> {
  const filteredResults: FilteredScrapeResult[] = []

  for (const userResult of scrapeResults) {
    try {
      logger.info(`[TweetFilter] Starting tweet filtering for @${userResult.username}`)

      const tweets = userResult.tweets
      if (!tweets || tweets.length === 0) {
        logger.warn(`[TweetFilter] No tweets found for @${userResult.username}`)
        filteredResults.push({
          ...userResult,
          filteredTweets: [],
        })
        continue
      }

      // If less than 25 tweets, use all of them
      if (tweets.length < 25) {
        logger.info(
          `[TweetFilter] User @${userResult.username} has only ${tweets.length} tweets, using all`,
        )
        filteredResults.push({
          ...userResult,
          filteredTweets: tweets,
        })
        continue
      }

      // Process tweets in batches
      const selectedTweets = await selectRelevantTweets(tweets, userResult.username)

      logger.info(
        `[TweetFilter] Selected ${selectedTweets.length} tweets for @${userResult.username} from ${tweets.length} total`,
      )

      filteredResults.push({
        ...userResult,
        filteredTweets: selectedTweets,
      })
    } catch (error) {
      logger.error(`[TweetFilter] Error filtering tweets for @${userResult.username}:`, error)
      // On error, use all tweets to avoid data loss
      filteredResults.push({
        ...userResult,
        filteredTweets: userResult.tweets,
      })
    }
  }

  return filteredResults
}

async function selectRelevantTweets(
  tweets: DatabaseTweet[],
  username: string,
): Promise<DatabaseTweet[]> {
  const selectedTweets: DatabaseTweet[] = []

  // Limit to 500 tweets maximum for processing
  let tweetsToProcess = tweets
  if (tweets.length > 500) {
    // Shuffle and take 500 to get a diverse sample
    tweetsToProcess = [...tweets].sort(() => 0.5 - Math.random()).slice(0, 500)
    logger.info(`[TweetFilter] Limiting to 500 tweets for @${username} from ${tweets.length} total`)
  }

  // Create groups of 25 tweets
  const groups: DatabaseTweet[][] = []
  const maxGroups = Math.min(20, Math.floor(tweetsToProcess.length / 25))

  for (let i = 0; i < maxGroups; i++) {
    const startIndex = i * 25
    const endIndex = startIndex + 25
    groups.push(tweetsToProcess.slice(startIndex, endIndex))
  }

  logger.info(`[TweetFilter] Processing ${groups.length} groups of tweets for @${username}`)

  // Process each group
  for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
    const group = groups[groupIndex]

    try {
      const tweetTexts = group
        .map((tweet: DatabaseTweet, index: number) => `${index + 1}. ${tweet.fullText}`)
        .join("\n\n")

      const prompt = `You are analyzing tweets from a Twitter user to create a character file that will be used to generate posts that sound EXACTLY like this user.

From the following 25 tweets, select the 5 most relevant and diverse tweets that best represent this user's voice, writing style, and personality. These tweets should be the most useful for understanding how this person writes and what they talk about.

Criteria for selection:
- Most representative of the user's unique voice and writing style
- Diverse in topics and content types
- High quality and substantive (avoid low-effort posts)
- Show personality, opinions, or expertise
- Demonstrate the user's communication patterns

Here are the 25 tweets to analyze:

${tweetTexts}

Please respond with ONLY the numbers (1-25) of the 5 selected tweets, separated by commas. For example: 3,7,12,18,23`

      const response = await callLLM<string>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        maxTokens: 100,
        temperature: 0.1,
        provider: "anthropic",
        modelSize: "medium",
        tracking: {
          tags: ["sigma-engine"],
          metadata: {
            platform: "twitter",
            operation: "crawl",
          },
          userId: username,
        },
      })

      if (!response) {
        logger.warn(`[TweetFilter] Failed to get LLM response for group ${groupIndex + 1}`)
        continue
      }

      // Parse the response to get selected indices
      const indices = response
        .split(",")
        .map((num: string) => parseInt(num.trim()) - 1) // Convert to 0-based indexing
        .filter((index: number) => index >= 0 && index < 25) // Validate indices

      // Add selected tweets from this group
      indices.forEach((index: number) => {
        if (group[index]) {
          selectedTweets.push(group[index])
        }
      })

      logger.info(
        `[TweetFilter] Group ${groupIndex + 1}/${groups.length} for @${username}: Selected ${indices.length} tweets`,
      )

      // Small delay to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, 200))
    } catch (error) {
      logger.error(
        `[TweetFilter] Error processing group ${groupIndex + 1} for @${username}:`,
        error,
      )
      // Continue with next group on error
    }
  }

  // If we couldn't select enough tweets, ensure we have at least 25
  if (selectedTweets.length < 25 && tweets.length >= 25) {
    logger.warn(
      `[TweetFilter] Only selected ${selectedTweets.length} tweets for @${username}, adding more to reach minimum`,
    )

    // Add tweets that weren't already selected
    const selectedIds = new Set(selectedTweets.map((t: DatabaseTweet) => t.id))
    const additionalTweets = tweets
      .filter((t: DatabaseTweet) => !selectedIds.has(t.id))
      .slice(0, 25 - selectedTweets.length)

    selectedTweets.push(...additionalTweets)
  }

  return selectedTweets
}
