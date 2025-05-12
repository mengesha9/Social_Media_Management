import { rawAnalyticsQueue } from "../queues/index.js"
import { config } from "../config/index.js"
import TwitterPipeline from "../../twitter/TwitterPipeline.js"
import { AgentLogger } from "../../agents/utils/logger.js"

const logger = new AgentLogger("AnalyticsWorker")

// Process analytics jobs
rawAnalyticsQueue.process(
  "analyze",
  config.queue.limits.maxConcurrent,
  async (job) => {
    const { username, agentId, startDate, endDate } = job.data

    try {
      logger.start(`Starting raw analytics process for ${username}`)
      logger.info(`Job data received: ${JSON.stringify(job.data, null, 2)}`)
      logger.info(`Analyzing data from ${startDate} to ${endDate}`)

      // Initialize Twitter pipeline with progress callback and date range
      const pipeline = new TwitterPipeline(username, {
        inMemoryMode: true,
        onProgress: (progress) => {
          job.progress(progress)
        },
        dateRange: {
          start: startDate,
          end: endDate,
        },
        maxTweets: 1000, // Reasonable limit for time-based analysis
      })

      // Update job progress for initialization
      job.progress(5)

      // Run Twitter pipeline
      logger.info(
        "Starting Twitter data collection within specified date range"
      )
      const { tweets } = await pipeline.run()
      logger.success(
        `Twitter data collection completed - ${tweets.length} tweets collected`
      )
      // Update final progress
      job.progress(100)

      // Return comprehensive results
      logger.success(
        `Raw analytics processing completed successfully with ${tweets.length} tweets, sending request to:
        ${config.server.baseURL}/twitter-scraper/agent/analytics/${agentId}/update-table 
        `
      )

      const res = await fetch(
        `${config.server.baseURL}/twitter-scraper/agent/analytics/${agentId}/update-table`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.SCRAPER_SECRET}`,
          },
          body: JSON.stringify({
            status: "success",
            data: tweets,
            totalTweets: tweets.length,
          }),
        }
      )

      if (!res.ok) {
        logger.error(`Failed to update analytics table: ${res.statusText}`)
        throw new Error(`HTTP error! status: ${res.status}`)
      }

      logger.success(
        `Successfully updated analytics table for agent ${agentId}`
      )

      return {
        status: "success",
        data: tweets,
        totalTweets: tweets.length,
        agentId,
      }
    } catch (error) {
      logger.error("Analytics processing failed", error)
      throw error
    }
  }
)
