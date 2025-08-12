import { db, memoriesTable, agentsTable, and, eq, gte, desc, sql } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { z } from "zod"

export interface TweetData {
  id: string
  content: string
  username: string
  likes: number
  retweets: number
  replies: number
  createdAt: Date
}

export class DailyReportService {
  private agentId: string

  constructor(agentId: string) {
    this.agentId = agentId
  }

  async generateDailyReport() {
    // Commented out daily report generation - returning "Coming soon" instead
    return {
      culturalReport: "## Summary\nComing soon",
      feedReport: "## Summary\nComing soon",
      sentimentReport: "## Summary\nComing soon",
      selectedTweetIds: [],
      totalTweetsAnalyzed: 0
    }
    
    // Original implementation commented out:
    /*
    try {
      const { tweets, totalAnalyzed } = await this.selectTweetsForAnalysis()
      
      if (tweets.length === 0) {
        // Return empty report structure when no tweets available
        return {
          culturalReport: "## Summary\nNo data available for cultural analysis in the last 24 hours.\n\n## Recommendations\n- Ensure the agent is actively monitoring Twitter feeds\n- Enable passive timeline fetching\n- Check agent credentials and status",
          feedReport: "## Summary\nNo feed data available for analysis in the last 24 hours.\n\n## Recommendations\n- Enable passive timeline fetching to collect feed data\n- Verify agent is running and connected",
          sentimentReport: "## Summary\nNo sentiment data available for analysis in the last 24 hours.\n\n## Recommendations\n- Start collecting tweets to enable sentiment analysis\n- Check agent configuration",
          selectedTweetIds: [],
          totalTweetsAnalyzed: 0
        }
      }
      
      if (tweets.length < 10) {
        // Return limited analysis warning when very few tweets
        return {
          culturalReport: `## Summary\nLimited data available - only ${tweets.length} tweets found in the last 24 hours. Analysis may not be representative.\n\n## Note\nMinimum 10 tweets recommended for meaningful cultural analysis. Current sample size is too small for reliable trend identification.`,
          feedReport: `## Summary\nInsufficient data - only ${tweets.length} tweets available. Feed performance metrics may be unreliable.\n\n## Note\nCollecting more data will improve analysis accuracy.`,
          sentimentReport: `## Summary\nMinimal data - only ${tweets.length} tweets found. Sentiment percentages may not reflect actual trends.\n\n## Note\nLarger sample size needed for accurate sentiment analysis.`,
          selectedTweetIds: tweets.map(t => t.id),
          totalTweetsAnalyzed: totalAnalyzed
        }
      }

      logger.info("Generating daily reports", {
        context: "DailyReportService.generateDailyReport",
        agentId: this.agentId,
        selectedTweets: tweets.length,
        totalAnalyzed,
        timestamp: new Date().toISOString()
      })

      // Generate all three reports in parallel
      const [culturalReport, feedReport, sentimentReport] = await Promise.all([
        this.generateCulturalReport(tweets),
        this.generateFeedReport(tweets),
        this.generateSentimentReport(tweets)
      ])

      return {
        culturalReport,
        feedReport,
        sentimentReport,
        selectedTweetIds: tweets.map(t => t.id),
        totalTweetsAnalyzed: totalAnalyzed
      }
    } catch (error) {
      logger.error("Error generating daily report", {
        context: "DailyReportService.generateDailyReport",
        agentId: this.agentId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString()
      })
      throw error
    }
    */
  }

  private async selectTweetsForAnalysis(): Promise<{ tweets: TweetData[], totalAnalyzed: number }> {
    // Get tweets from the last 24 hours
    const twentyFourHoursAgo = new Date()
    twentyFourHoursAgo.setHours(twentyFourHoursAgo.getHours() - 24)

    try {
      logger.info("Tweet fetching started", {
        context: "DailyReportService.selectTweetsForAnalysis",
        agentId: this.agentId,
        currentTime: new Date().toISOString(),
        lookingFrom: twentyFourHoursAgo.toISOString(),
        timestamp: new Date().toISOString()
      })
      
      // First, try a simple query to check if the table exists
      try {
        await db.select().from(memoriesTable).limit(1)
      } catch (tableCheckError: any) {
        logger.error("Memories table check failed", {
          context: "DailyReportService.selectTweetsForAnalysis",
          agentId: this.agentId,
          error: tableCheckError.message,
          errorCode: tableCheckError.code,
          timestamp: new Date().toISOString()
        })
        if (tableCheckError.message?.includes("does not exist") || tableCheckError.code === "42P01") {
          logger.error("Memories table does not exist", {
            context: "DailyReportService.selectTweetsForAnalysis",
            agentId: this.agentId,
            action: "Please ensure database migrations have been applied",
            timestamp: new Date().toISOString()
          })
          return { tweets: [], totalAnalyzed: 0 }
        }
      }
      
      // Get total count for reporting
      const countResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(memoriesTable)
        .where(
          and(
            eq(memoriesTable.agentId, this.agentId),
            eq(memoriesTable.action, "fetch"),
            eq(memoriesTable.platform, "twitter"),
            gte(memoriesTable.createdAt, twentyFourHoursAgo)
          )
        )
      
      const totalCount = Number(countResult[0]?.count || 0)
      logger.info("Tweet count retrieved", {
        context: "DailyReportService.selectTweetsForAnalysis",
        agentId: this.agentId,
        totalTweets24h: totalCount,
        timestamp: new Date().toISOString()
      })
      
      if (totalCount === 0) {
        // If no tweets in 24 hours, try last 7 days for testing
        const sevenDaysAgo = new Date()
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
        
        const extendedCountResult = await db
          .select({ count: sql<number>`count(*)` })
          .from(memoriesTable)
          .where(
            and(
              eq(memoriesTable.agentId, this.agentId),
              eq(memoriesTable.action, "fetch"),
              eq(memoriesTable.platform, "twitter"),
              gte(memoriesTable.createdAt, sevenDaysAgo)
            )
          )
        
        const extendedCount = Number(extendedCountResult[0]?.count || 0)
        
        if (extendedCount === 0) {
          return { tweets: [], totalAnalyzed: 0 }
        }
        
        logger.info("Using extended time range", {
          context: "DailyReportService.selectTweetsForAnalysis",
          agentId: this.agentId,
          reason: "No tweets in 24 hours",
          extendedCount,
          timeRange: "7 days",
          timestamp: new Date().toISOString()
        })
        
        // Use 7 days data for analysis
        twentyFourHoursAgo.setDate(twentyFourHoursAgo.getDate() - 6) // Make it 7 days
      }
      
      // For now, fetch all tweets and sort in memory
      // TODO: Optimize with SQL-based engagement scoring
      const allTweets = await db
        .select({
          id: memoriesTable.id,
          platformId: memoriesTable.platformId,
          content: memoriesTable.content,
          tags: memoriesTable.tags,
          targetUserId: memoriesTable.targetUserId,
          createdAt: memoriesTable.createdAt
        })
        .from(memoriesTable)
        .where(
          and(
            eq(memoriesTable.agentId, this.agentId),
            eq(memoriesTable.action, "fetch"),
            eq(memoriesTable.platform, "twitter"),
            gte(memoriesTable.createdAt, twentyFourHoursAgo)
          )
        )
        .orderBy(desc(memoriesTable.createdAt))
        .limit(500) // Reasonable limit to prevent memory issues
        
      logger.info("Tweets fetched from database", {
        context: "DailyReportService.selectTweetsForAnalysis",
        agentId: this.agentId,
        fetchedCount: allTweets.length,
        timestamp: new Date().toISOString()
      })
      
      // Parse tweets and prepare data
      const parsedTweets: TweetData[] = allTweets.map(tweet => {
        const content = tweet.content || ""
        
        // Extract metrics from content using regex
        const likesMatch = content.match(/(\d+)\s*likes?/i)
        const retweetsMatch = content.match(/(\d+)\s*retweets?/i)
        const repliesMatch = content.match(/(\d+)\s*replies/i)
        
        // Try to extract username from content
        const usernameMatch = content.match(/@(\w+):/)
        const username = tweet.targetUserId || (usernameMatch ? usernameMatch[1] : "unknown")
        
        // Extract actual tweet content
        const tweetContent = content.includes(":") ? content.split(":").slice(1).join(":").trim() : content
        
        return {
          id: tweet.id || "",
          content: tweetContent,
          username: username,
          likes: likesMatch ? parseInt(likesMatch[1]) : 0,
          retweets: retweetsMatch ? parseInt(retweetsMatch[1]) : 0,
          replies: repliesMatch ? parseInt(repliesMatch[1]) : 0,
          createdAt: tweet.createdAt
        }
      })

      // Calculate engagement scores and sort
      const tweetsWithEngagement = parsedTweets.map(tweet => ({
        ...tweet,
        engagementScore: tweet.likes + (tweet.retweets * 2) + (tweet.replies * 1.5)
      }))
      
      tweetsWithEngagement.sort((a, b) => b.engagementScore - a.engagementScore)
      
      // Select top 100 tweets
      const selectedTweets = tweetsWithEngagement
        .slice(0, 100)
        .map(({ engagementScore, ...tweet }) => tweet)
      
      logger.info("Top tweets selected by engagement", {
        context: "DailyReportService.selectTweetsForAnalysis",
        agentId: this.agentId,
        selectedCount: selectedTweets.length,
        timestamp: new Date().toISOString()
      })

      return {
        tweets: selectedTweets,
        totalAnalyzed: totalCount || allTweets.length
      }
    } catch (error) {
      logger.error("Error in selectTweetsForAnalysis", {
        context: "DailyReportService.selectTweetsForAnalysis",
        agentId: this.agentId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString()
      })
      
      // Check if it's a database table error
      if (error instanceof Error && error.message.includes("relation") && error.message.includes("does not exist")) {
        logger.error("Database table missing", {
          context: "DailyReportService.selectTweetsForAnalysis",
          agentId: this.agentId,
          table: "memories",
          action: "Please ensure database migrations have been applied",
          timestamp: new Date().toISOString()
        })
        return { tweets: [], totalAnalyzed: 0 }
      }
      
      // Re-throw other errors
      throw error
    }
  }

  private selectRandomTweets(tweets: any[], count: number): any[] {
    const shuffled = [...tweets]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    return shuffled.slice(0, count)
  }

  private async generateCulturalReport(tweets: TweetData[]) {
    const culturalReportSchema = z.object({
      report: z.string().describe("Full cultural report in markdown format")
    })

    const prompt = `Analyze these ${tweets.length} tweets and provide a cultural insights report in markdown format.

Tweets to analyze:
${tweets.map(t => `@${t.username}: ${t.content} [${t.likes} likes, ${t.retweets} retweets]`).join("\n\n")}

Generate a report with these sections:

## Summary
Write 3-4 sentences with specific metrics. Include the top trend by engagement.

## Key Cultural Trends
List 4-5 trends. For each:
- **Trend Name** (high/medium/low impact)
  - Description with specific metrics
  - Examples: Quote 2-3 actual tweets
  - Action: One specific thing brands can do this week

## Key Influencers
List 3-4 influencers:
- **@username**: Their impact (include avg engagement)

## Strategic Recommendations
5-6 bullet points with specific actions and expected outcomes.

BE SPECIFIC. Use real numbers from the data. Quote actual tweets. Avoid generic language.`

    try {
      const response = await callLLM<z.infer<typeof culturalReportSchema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        maxTokens: 4000,
        maxTimeout: 120000, // Increase timeout to 2 minutes
        zodSchema: culturalReportSchema
      })

      if (!response) {
        logger.error("LLM returned no response for cultural report", {
          context: "DailyReportService.generateCulturalReport",
          agentId: this.agentId,
          timestamp: new Date().toISOString()
        })
        return "## Cultural Report\n\n*Report generation failed. Please try again later.*"
      }

      // Validate response length
      if (response.report.length > 50000) {
        logger.warn("Cultural report too long, truncating", {
          context: "DailyReportService.generateCulturalReport",
          agentId: this.agentId,
          originalLength: response.report.length,
          maxLength: 50000,
          timestamp: new Date().toISOString()
        })
        return response.report.substring(0, 50000) + "\n\n*[Report truncated due to length]*"
      }

      return response.report
    } catch (error) {
      logger.error("Error in generateCulturalReport", {
        context: "DailyReportService.generateCulturalReport",
        agentId: this.agentId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString()
      })
      
      // Return a fallback report instead of throwing
      return `## Cultural Report

*Report generation encountered an error.*

**Error Details:** ${error instanceof Error ? error.message : 'Unknown error'}

**Fallback Analysis:**
- Analyzed ${tweets.length} tweets
- Top engagement: ${Math.max(...tweets.map(t => t.likes))} likes
- Most active user: @${tweets.reduce((a, b) => a.likes > b.likes ? a : b).username}

Please try regenerating the report later.`
    }
  }

  private async generateFeedReport(tweets: TweetData[]) {
    const feedReportSchema = z.object({
      report: z.string().describe("Full feed performance report in markdown format")
    })

    const prompt = `Analyze these ${tweets.length} tweets for feed performance and generate a report in markdown format.

Tweets to analyze:
${tweets.map(t => `ID: ${t.id}
@${t.username}: ${t.content}
Metrics: ${t.likes} likes, ${t.retweets} retweets, ${t.replies} replies
Time: ${t.createdAt.toISOString()}`).join("\n\n")}

Generate a report with these sections:

## Summary
3-4 sentences with average engagement, top performer metrics, and key insight.

## Top Performing Content
List top 5 tweets:
1. "Tweet preview..." - X likes, Y retweets, Z% engagement rate

## Content Patterns
List 3-4 patterns:
- **Pattern Name**: Average metrics (X occurrences)
  - Why it works: Specific explanation with example

## Optimal Posting Times
Based on the data, list best times with evidence.

## Recommendations
5-6 specific actions with expected impact.

Use REAL numbers from the data. Be specific, not generic.`

    try {
      const response = await callLLM<z.infer<typeof feedReportSchema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        maxTokens: 4000,
        maxTimeout: 120000,
        zodSchema: feedReportSchema
      })

      if (!response) {
        logger.error("LLM returned no response for feed report", {
          context: "DailyReportService.generateFeedReport",
          agentId: this.agentId,
          timestamp: new Date().toISOString()
        })
        return "## Feed Report\n\n*Report generation failed. Please try again later.*"
      }

      if (response.report.length > 50000) {
        logger.warn("Feed report too long, truncating", {
          context: "DailyReportService.generateFeedReport",
          agentId: this.agentId,
          originalLength: response.report.length,
          maxLength: 50000,
          timestamp: new Date().toISOString()
        })
        return response.report.substring(0, 50000) + "\n\n*[Report truncated due to length]*"
      }

      return response.report
    } catch (error) {
      logger.error("Error in generateFeedReport", {
        context: "DailyReportService.generateFeedReport",
        agentId: this.agentId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString()
      })
      return `## Feed Report\n\n*Report generation failed: ${error instanceof Error ? error.message : 'Unknown error'}*`
    }
  }

  private async generateSentimentReport(tweets: TweetData[]) {
    const sentimentReportSchema = z.object({
      report: z.string().describe("Full sentiment analysis report in markdown format")
    })

    const prompt = `Analyze sentiment in these ${tweets.length} tweets and generate a report in markdown format.

Tweets to analyze:
${tweets.map(t => `@${t.username}: ${t.content} [${t.likes} likes, ${t.retweets} retweets]`).join("\n\n")}

Generate a report with these sections:

## Summary
3-4 sentences with exact sentiment percentages and key finding.

## Overall Sentiment
- Positive: X% (Y tweets)
- Neutral: X% (Y tweets) 
- Negative: X% (Y tweets)

## Key Themes
List 4-5 themes:
- **Theme Name** (positive/negative/neutral)
  - Examples: Quote 1-2 tweets
  - Impact: Why this matters for brands

## Risks to Monitor
List any risks:
- **[SEVERITY] Risk**: Description
  - Action: Specific mitigation step

## Recommendations
5-6 bullet points with specific actions based on the sentiment analysis.

Count ACTUAL tweets. Use REAL percentages. Quote ACTUAL text.`

    try {
      const response = await callLLM<z.infer<typeof sentimentReportSchema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        maxTokens: 4000,
        maxTimeout: 120000,
        zodSchema: sentimentReportSchema
      })

      if (!response) {
        logger.error("LLM returned no response for sentiment report", {
          context: "DailyReportService.generateSentimentReport",
          agentId: this.agentId,
          timestamp: new Date().toISOString()
        })
        return "## Sentiment Report\n\n*Report generation failed. Please try again later.*"
      }

      if (response.report.length > 50000) {
        logger.warn("Sentiment report too long, truncating", {
          context: "DailyReportService.generateSentimentReport",
          agentId: this.agentId,
          originalLength: response.report.length,
          maxLength: 50000,
          timestamp: new Date().toISOString()
        })
        return response.report.substring(0, 50000) + "\n\n*[Report truncated due to length]*"
      }

      return response.report
    } catch (error) {
      logger.error("Error in generateSentimentReport", {
        context: "DailyReportService.generateSentimentReport",
        agentId: this.agentId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString()
      })
      return `## Sentiment Report\n\n*Report generation failed: ${error instanceof Error ? error.message : 'Unknown error'}*`
    }
  }
}