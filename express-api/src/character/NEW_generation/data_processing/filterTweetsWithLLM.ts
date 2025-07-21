import { GenerationStepData } from "@squib/db"
import CHARACTER_GEN_CONFIG, { LLMProvider } from "../character-gen-config"
import { RettiwtScrapeResult } from "../scraping/scrapeTwitterAccounts"
import callLLM from "@squib/llm"
import getModelApi from "../utils/getModelApi"
import updateDbProgress from "../utils/updateDbProgress"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"
import logger from "@squib/logger"

export type FilteredTweet = {
  username: string
  twitterName: string
  bio: string | null
  selectedTweets: string[]
}

export default async function filterTweetsWithLLM(tweets: RettiwtScrapeResult[]) {
  try {
    const startTime = new Date()
    // make sure that atleast 1 user has more than 25 tweets

    logger.info(
      `[Filtering Tweets] Starting tweet filtering process using ${CHARACTER_GEN_CONFIG.llmProvider}...`,
    )
    const { data: selectedTweetsData, errors } = await selectRelevantPosts(
      tweets,
      CHARACTER_GEN_CONFIG.llmProvider,
    )

    // Combine the original user data with their selected tweets
    const result = tweets.map((user, index) => ({
      username: user.username,
      twitterName: user.twitterName,
      bio: user.bio,
      selectedTweets: selectedTweetsData[index] || [],
    }))

    const endTime = new Date()
    const duration = endTime.getTime() - startTime.getTime()

    logger.info(`[Filtering Tweets] Tweet filtering completed successfully in ${duration / 1000}s`)

    return {
      data: result as FilteredTweet[],
      errors: errors,
    }
  } catch (error) {
    logger.error(`[Filtering Tweets] Critical error in filterTweetsWithLLM:`, error)
    return {
      data: null,
      errors: [error instanceof Error ? error.message : "Unknown error"],
    }
  }
}

async function selectRelevantPosts(
  twitterScrapeResults: RettiwtScrapeResult[],
  provider: LLMProvider,
) {
  const errors: string[] = []
  try {
    const { data: client, error: clientError } = await getModelApi(provider)
    if (clientError || !client) {
      logger.error(`[Filtering Tweets] Error getting model api for ${provider}:`, clientError)
      return {
        data: [],
        errors: ["Failed to filter"],
      }
    }

    const allSelectedTweets: string[][] = []

    for (const user of twitterScrapeResults) {
      const { username } = user
      const contentStrings = user.tweets.map((tweet) => tweet.fullText)

      if (!contentStrings || contentStrings.length === 0) {
        logger.info(`[Filtering Tweets] No content strings found for user: ${username}`)
        errors.push(`Not enough data for @${username}`)
        allSelectedTweets.push([])
        continue
      }

      // Step 1: Handle tweet selection and grouping
      let tweetsToProcess = contentStrings

      // If more than 500 tweets, randomly select 500
      if (tweetsToProcess.length > 500) {
        const shuffled = [...tweetsToProcess].sort(() => 0.5 - Math.random())
        tweetsToProcess = shuffled.slice(0, 500)
      }

      // Create groups of exactly 25 tweets
      const groups: string[][] = []
      const maxGroups = Math.min(20, Math.floor(tweetsToProcess.length / 25))

      for (let i = 0; i < maxGroups; i++) {
        const startIndex = i * 25
        const endIndex = startIndex + 25
        groups.push(tweetsToProcess.slice(startIndex, endIndex))
      }

      // Step 2: Process each group with LLM
      const userSelectedTweets: string[] = []

      for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
        const group = groups[groupIndex]
        const maxAttempts = 3
        let attempts = 0
        let groupProcessed = false

        while (!groupProcessed && attempts < maxAttempts) {
          try {
            attempts++

            const prompt = `You are analyzing tweets from a Twitter user to create a character file that will be used to generate posts that sound EXACTLY like this user.
    
    From the following 25 tweets, select the 5 most relevant and diverse tweets that best represent this user's voice, writing style, and personality. These tweets should be the most useful for understanding how this person writes and what they talk about.
    
    Criteria for selection:
    - Most representative of the user's unique voice and writing style
    - Diverse in topics and content types
    - High quality and substantive (avoid low-effort posts)
    - Show personality, opinions, or expertise
    - Demonstrate the user's communication patterns
    
    Here are the 25 tweets to analyze:
    
    ${group.map((tweet, index) => `${index + 1}. ${tweet}`).join("\n\n")}
    
    Please respond with ONLY the numbers (1-25) of the 5 selected tweets, separated by commas. For example: 3,7,12,18,23`

            const selectedIndices = await callLLM<string>(prompt, {
              apiKey: ANTHROPIC_CHAR_KEY,
              systemPrompt:
                "Only respond with the numbers of the 5 selected tweets, separated by commas. For example: 3,7,12,18,23. Do not include any other text or comments.",
              maxTokens: 100,
            })

            if (!selectedIndices) {
              throw new Error("No response from LLM or request timeout")
            }

            // Parse the response to get the selected tweet indices
            const indices = selectedIndices
              .split(",")
              .map((num: string) => parseInt(num.trim()) - 1) // Convert to 0-based indexing
              .filter((index: number) => index >= 0 && index < 25) // Validate indices

            if (indices.length !== 5) {
              throw new Error(
                `Invalid response format: expected 5 indices, got ${indices.length} from model`,
              )
            }
            indices.forEach((index: number) => {
              if (group[index]) {
                userSelectedTweets.push(group[index])
              }
            })
            groupProcessed = true
          } catch (error) {
            if (attempts >= maxAttempts) {
              errors.push(`Failed to process data for @${username}`)
              continue
            }
            logger.error(
              `[Filtering Tweets] Error processing group ${groupIndex + 1} for user ${username}, attempt ${attempts}/${maxAttempts}:`,
              error,
            )
            // Wait 5 seconds before retrying
            await new Promise((resolve) => setTimeout(resolve, 5000))
          }
        }
      }

      allSelectedTweets.push(userSelectedTweets)
    }

    return {
      data: allSelectedTweets,
      errors: errors,
    }
  } catch (error) {
    logger.error(`[Filtering Tweets] Error in selectRelevantPosts using ${provider}:`, error)
    errors.push(error instanceof Error ? error.message : "Unknown error in selectRelevantPosts")
    return {
      data: [],
      errors: errors as string[],
    }
  }
}
