import { Tweet } from "rettiwt-api"

type TwitterScrapeResult = {
  tweets: Tweet[]
  cursors: string[]
  contentStrings: string[]
  topContentStrings: string[]
  username: string
  authorId: string
  twitterName: string
  bio: string
}

type LLMProvider = "together" | "anthropic" | "openai"

type SelectRelevantPostsResult = {
  data: string[][]
  error: string | null
}

type FilterTweetsResult = {
  data: {
    username: string
    authorId: string
    twitterName: string
    bio: string
    selectedTweets: string[]
  }[]
  error: string | null
}

async function selectRelevantPosts(
  twitterScrapeResults: TwitterScrapeResult[],
  provider: LLMProvider
): Promise<SelectRelevantPostsResult> {
  try {
    // Initialize the appropriate client based on provider
    let client: any
    let apiKey: string | undefined

    switch (provider) {
      case "together":
        const Together = (await import("together-ai")).default
        apiKey = process.env.TOGETHER_API_KEY
        if (!apiKey) {
          return {
            data: [],
            error: "TOGETHER_API_KEY not set",
          }
        }
        client = new Together({ apiKey })
        break

      case "anthropic":
        const Anthropic = (await import("@anthropic-ai/sdk")).default
        apiKey = process.env.ANTHROPIC_API_KEY
        if (!apiKey) {
          return {
            data: [],
            error: "ANTHROPIC_API_KEY not set",
          }
        }
        client = new Anthropic({ apiKey })
        break

      case "openai":
        const OpenAI = (await import("openai")).default
        apiKey = process.env.OPENAI_API_KEY
        if (!apiKey) {
          return {
            data: [],
            error: "OPENAI_API_KEY not set",
          }
        }
        client = new OpenAI({ apiKey })
        break

      default:
        return {
          data: [],
          error: `Unsupported provider: ${provider}`,
        }
    }

    const allSelectedTweets: string[][] = []

    for (const user of twitterScrapeResults) {
      const { contentStrings, username } = user

      if (!contentStrings || contentStrings.length === 0) {
        console.log(`No content strings found for user: ${username}`)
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

      console.log(`Processing ${groups.length} groups for user: ${username}`)

      // Step 2: Process each group with LLM
      const userSelectedTweets: string[] = []

      for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
        const group = groups[groupIndex]

        try {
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

          let response: any
          let selectedIndices: string | null = null

          // Make API call based on provider
          switch (provider) {
            case "together":
              response = await client.chat.completions.create({
                model: "meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo",
                messages: [
                  {
                    role: "user",
                    content: prompt,
                  },
                ],
                max_tokens: 100,
                temperature: 0.1,
              })
              selectedIndices = response.choices[0]?.message?.content?.trim()
              break

            case "anthropic":
              response = await client.messages.create({
                model: "claude-sonnet-4-20250514",
                max_tokens: 100,
                temperature: 0.1,
                messages: [
                  {
                    role: "user",
                    content: prompt,
                  },
                ],
              })
              selectedIndices = response.content[0]?.text?.trim()
              break

            case "openai":
              response = await client.chat.completions.create({
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content: prompt,
                  },
                ],
                max_tokens: 100,
                temperature: 0.1,
              })
              selectedIndices = response.choices[0]?.message?.content?.trim()
              break
          }

          if (selectedIndices) {
            // Parse the response to get the selected tweet indices
            const indices = selectedIndices
              .split(",")
              .map((num) => parseInt(num.trim()) - 1) // Convert to 0-based indexing
              .filter((index) => index >= 0 && index < 25) // Validate indices

            // Add the selected tweets to the user's collection
            indices.forEach((index) => {
              if (group[index]) {
                userSelectedTweets.push(group[index])
              }
            })

            console.log(
              `Group ${groupIndex + 1}/${groups.length} for ${username}: Selected ${indices.length} tweets using ${provider}`
            )
          } else {
            console.warn(
              `No valid response for group ${groupIndex + 1} for user ${username} using ${provider}`
            )
          }

          // Add a small delay to avoid rate limiting
          await new Promise((resolve) => setTimeout(resolve, 200))
        } catch (error) {
          console.error(
            `Error processing group ${groupIndex + 1} for user ${username} using ${provider}:`,
            error
          )
          // Continue with next group on error
        }
      }

      allSelectedTweets.push(userSelectedTweets)
      console.log(
        `Completed processing for ${username}: ${userSelectedTweets.length} total selected tweets using ${provider}`
      )
    }

    return {
      data: allSelectedTweets,
      error: null,
    }
  } catch (error) {
    console.error(`Error in selectRelevantPosts using ${provider}:`, error)
    return {
      data: [],
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

export default async function filterTweetsWithLLM(
  tweets: TwitterScrapeResult[],
  provider: LLMProvider = "together"
): Promise<FilterTweetsResult> {
  try {
    console.log(`Starting tweet filtering process using ${provider}...`)

    const { data: selectedTweetsData, error } = await selectRelevantPosts(
      tweets,
      provider
    )

    if (error) {
      return {
        data: [],
        error: error,
      }
    }

    // Combine the original user data with their selected tweets
    const result = tweets.map((user, index) => ({
      username: user.username,
      authorId: user.authorId,
      twitterName: user.twitterName,
      bio: user.bio,
      selectedTweets: selectedTweetsData[index] || [],
    }))

    console.log(`Tweet filtering completed successfully using ${provider}`)

    return {
      data: result,
      error: null,
    }
  } catch (error) {
    console.error(`Error in filterTweetsWithLLM using ${provider}:`, error)
    return {
      data: [],
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
