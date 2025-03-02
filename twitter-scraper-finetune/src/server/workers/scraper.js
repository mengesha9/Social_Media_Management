import {
  scraperQueue,
  rateLimitQueue,
  fallbackQueue,
} from "../queues/index.js";
import { config } from "../config/index.js";
import TwitterPipeline from "../../twitter/TwitterPipeline.js";
import { CharacterGenerator } from "../../agents/character-generator.js";
import { fetchArticleText } from "../../blog/scrapeBlogs.js";
import { AgentLogger } from "../../agents/utils/logger.js";

const logger = new AgentLogger("ScraperWorker");

// Process main scraping jobs
scraperQueue.process(
  "scrape",
  config.queue.limits.maxConcurrent,
  async (job) => {
    const { username, websites = [], maxTweets } = job.data;

    try {
      logger.start(`Starting scraping process for ${username}`);
      logger.info(`Job data received: ${JSON.stringify(job.data, null, 2)}`);
      logger.info(
        `Websites to scrape: ${
          websites.length > 0 ? websites.join(", ") : "none"
        }`
      );

      // Initialize Twitter pipeline with progress callback
      const pipeline = new TwitterPipeline(username, {
        inMemoryMode: true,
        onProgress: (progress) => {
          job.progress(progress);
        },
      });

      // Update job progress for initialization
      job.progress(5);

      // Run Twitter pipeline and website scraping in parallel
      logger.info("Starting parallel processing of Twitter and websites");
      const [twitterData, websiteContents] = await Promise.all([
        // Twitter pipeline
        (async () => {
          logger.info("Starting Twitter data collection");
          const { tweets, analytics } = await pipeline.run();
          logger.success(
            `Twitter data collection completed - ${tweets.length} tweets collected`
          );
          return { tweets, analytics };
        })(),

        // Website scraping (if any websites provided)
        (async () => {
          if (!websites || websites.length === 0) {
            logger.info("No websites to scrape");
            return null;
          }

          logger.info(
            `Starting website content collection for ${websites.length} sites`
          );
          const websiteData = [];

          for (const url of websites) {
            try {
              logger.info(`Scraping website: ${url}`);
              const content = await fetchArticleText(url);
              if (content) {
                logger.success(
                  `Successfully scraped ${url} (${content.length} characters)`
                );
                websiteData.push({ url, content });
                logger.info(`Content preview: ${content.substring(0, 100)}...`);
              } else {
                logger.warn(`No content extracted from ${url}`);
              }
            } catch (error) {
              logger.error(`Failed to scrape ${url}`, error);
            }
          }

          logger.success(
            `Website scraping completed. Scraped ${websiteData.length} of ${websites.length} sites`
          );
          return websiteData.length > 0 ? websiteData : null;
        })(),
      ]);

      logger.info("Parallel processing completed");
      logger.info(`Website data collected: ${websiteContents ? "yes" : "no"}`);

      // Get recent and top tweets for character generation
      const recentTweets = twitterData.tweets.slice(0, 20);
      const recentTweetsText = recentTweets
        .map((tweet) => tweet.text)
        .join("\n");
      const topTweetsText = twitterData.analytics.engagement.topTweets
        .map((tweet) => tweet.text)
        .join("\n");

      // Generate character using CharacterGenerator
      logger.info("Starting character generation");
      const characterGenerator = new CharacterGenerator();
      const virtualsCharacter = await characterGenerator.generateCharacterCard(
        username,
        pipeline.profile,
        topTweetsText,
        recentTweetsText,
        websiteContents // Pass website data to character generator
      );

      // Process character data
      logger.info("Processing character data");
      const characterData = characterGenerator.processCharacterData(
        virtualsCharacter,
        twitterData.tweets,
        websiteContents
      );

      // Update final progress
      job.progress(100);

      // Return comprehensive results
      logger.success("Scraping job completed successfully");
      return {
        status: "success",
        data: {
          character: characterData,
          tweets: twitterData.tweets.slice(0, 1000), // Limit to most recent 1000 tweets
          analytics: twitterData.analytics,
          websiteData: websiteContents, // Include website data in response
          stats: {
            ...pipeline.stats,
            processingTime: `${pipeline.stats.duration}s`,
            tweetsPerMinute: pipeline.stats.tweetsPerMinute,
            successRate: pipeline.stats.successRate,
            websitesScraped: websiteContents ? websiteContents.length : 0,
            websitesTotal: websites.length,
          },
        },
      };
    } catch (error) {
      logger.error("Scraping failed", error);

      // Check if it's a rate limit error
      if (error.message.includes("rate limit")) {
        // Add to rate limit queue
        await rateLimitQueue.add({
          username,
          websites,
          retryCount: 0,
          lastError: error.message,
          timestamp: Date.now(),
        });

        throw new Error("Rate limit exceeded, job moved to rate limit queue");
      }

      throw error;
    }
  }
);

// Process rate limit queue
rateLimitQueue.process(config.queue.limits.maxConcurrent, async (job) => {
  const { username, websites, retryCount } = job.data;

  // If we've retried too many times, move to fallback
  if (retryCount >= config.twitter.maxRetries) {
    await fallbackQueue.add({
      username,
      websites,
      searchQuery: `from:${username}`,
      timestamp: Date.now(),
    });

    return {
      status: "moved_to_fallback",
      message: "Max retries exceeded, moved to fallback queue",
    };
  }

  try {
    // Wait for rate limit reset
    await new Promise((resolve) =>
      setTimeout(resolve, config.twitter.retryDelay * Math.pow(2, retryCount))
    );

    // Try scraping again
    await scraperQueue.add({ username, websites });

    return {
      status: "success",
      message: "Job moved back to main queue",
    };
  } catch (error) {
    // Increment retry count and try again
    await rateLimitQueue.add({
      ...job.data,
      retryCount: retryCount + 1,
      lastError: error.message,
      timestamp: Date.now(),
    });

    throw error;
  }
});

// Process fallback queue
fallbackQueue.process(config.queue.limits.maxConcurrent, async (job) => {
  const { username, websites, searchQuery } = job.data;

  try {
    const pipeline = new TwitterPipeline(username, {
      inMemoryMode: true,
      onProgress: (progress) => {
        job.progress(progress);
      },
    });

    // Use fallback collection method
    const results = await pipeline.collectWithFallback(searchQuery);
    const analytics = pipeline.generateAnalytics(results);

    return {
      status: "success",
      data: {
        tweets: results,
        analytics: analytics,
        stats: pipeline.stats,
      },
    };
  } catch (error) {
    throw error;
  }
});
