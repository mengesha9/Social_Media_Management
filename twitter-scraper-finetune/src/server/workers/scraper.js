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

const updateJobProgress = (job, progress) => {
  try {
    const cappedProgress = Math.min(progress, 99);
    job.progress(cappedProgress);
    logger.info(`Progress update: ${cappedProgress}%`);
  } catch (error) {
    logger.error(`Error updating job progress: ${error.message}`);
  }
};

scraperQueue.process(
  "scrape",
  config.queue.limits.maxConcurrent,
  async (job) => {
    const { username, websites = [], maxTweets } = job.data;
    const startTime = Date.now();

    try {
      logger.start(
        `Starting scraping process ${
          username ? `for ${username}` : "for websites"
        }`
      );
      logger.info(`Job data received: ${JSON.stringify(job.data, null, 2)}`);
      logger.info(
        `Websites to scrape: ${
          websites.length > 0 ? websites.join(", ") : "none"
        }`
      );

      const timeoutMS = config.queue.settings.timeout || 60000;
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => {
          reject(new Error(`Job timeout after ${timeoutMS}ms`));
        }, timeoutMS);
      });

      const jobPromise = async () => {
        const hasTwitter = !!username;
        const hasWebsites = websites && websites.length > 0;
        const hasBoth = hasTwitter && hasWebsites;

        const websiteProgressAllocation = hasTwitter ? 0 : 45;
        const agentProgressAllocation = hasTwitter ? 5 : 55;

        let currentProgress = hasTwitter ? 0 : 5;
        updateJobProgress(job, currentProgress);

        const totalAgentCount = 11;
        const progressPerAgent = agentProgressAllocation / totalAgentCount;

        let twitterData = null;
        if (username) {
          const pipeline = new TwitterPipeline(username, {
            inMemoryMode: true,
            onProgress: (twitterProgress) => {
              updateJobProgress(job, twitterProgress);
              currentProgress = twitterProgress;
            },
          });

          const { tweets, analytics } = await pipeline.run();
          logger.success(
            `Twitter data collection completed - ${tweets.length} tweets collected (${Date.now() - startTime}ms)`
          );

          // Add detailed logging to diagnose the issue
          logger.info(`Tweet data structure check: ${tweets ? 'Array with ' + tweets.length + ' tweets' : 'null or undefined'}`);
          logger.info(`Analytics data structure: ${JSON.stringify({
            hasAnalytics: !!analytics,
            analyticsKeys: analytics ? Object.keys(analytics) : 'none',
            hasEngagement: analytics && analytics.engagement ? 'yes' : 'no',
            engagementKeys: analytics && analytics.engagement ? Object.keys(analytics.engagement) : 'none',
            topTweetsExists: analytics && analytics.engagement && analytics.engagement.topTweets ? 'yes' : 'no',
            topTweetsLength: analytics && analytics.engagement && analytics.engagement.topTweets ? analytics.engagement.topTweets.length : 0
          })}`);

          twitterData = {
            tweets,
            analytics,
            profile: pipeline.profile,
            stats: {
              ...pipeline.stats,
              processingTime: `${pipeline.stats.duration}s`,
              tweetsPerMinute: pipeline.stats.tweetsPerMinute,
              successRate: pipeline.stats.successRate,
            },
          };
        } else {
          logger.info("No username provided, skipping Twitter data collection");
        }

        let websiteContents = null;
        if (websites && websites.length > 0) {
          logger.info(
            `Starting website content collection for ${websites.length} sites`
          );

          const websiteData = [];
          const progressPerWebsite =
            websiteProgressAllocation / websites.length;

          for (let i = 0; i < websites.length; i++) {
            const url = websites[i];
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

              if (!hasTwitter) {
                currentProgress = Math.round(5 + (i + 1) * progressPerWebsite);
                updateJobProgress(job, currentProgress);
              }
            } catch (error) {
              logger.error(`Failed to scrape ${url}`, error);
              if (!hasTwitter) {
                currentProgress = Math.round(5 + (i + 1) * progressPerWebsite);
                updateJobProgress(job, currentProgress);
              }
            }
          }

          logger.success(
            `Website scraping completed. Scraped ${websiteData.length} of ${websites.length} sites`
          );

          if (!hasTwitter) {
            currentProgress = Math.round(5 + websiteProgressAllocation);
            updateJobProgress(job, currentProgress);
          }

          websiteContents = websiteData.length > 0 ? websiteData : null;
        } else {
          logger.info("No websites to scrape");
          if (!hasTwitter) {
            currentProgress = 5;
          }
        }

        let characterData = null;
        let transformedCharacterData = null;

        if (twitterData || websiteContents) {
          logger.info("Starting character generation");

          let completedAgents = 0;
          const updateAgentProgress = () => {
            completedAgents++;

            if (hasTwitter) {
              currentProgress = Math.round(
                95 + completedAgents * progressPerAgent
              );
            } else {
              currentProgress = Math.round(
                5 +
                  websiteProgressAllocation +
                  completedAgents * progressPerAgent
              );
            }

            updateJobProgress(job, Math.min(currentProgress, 99));
            logger.info(
              `Agent progress: ${completedAgents}/${totalAgentCount} (${currentProgress}%)`
            );
          };

          try {
            const characterGenerator = new CharacterGenerator();

            let topTweetsText = "";
            let recentTweetsText = "";
            if (twitterData) {
              const recentTweets = twitterData.tweets.slice(0, 20);
              recentTweetsText = recentTweets
                .map((tweet) => tweet.text)
                .join("\n");
              
              // Add null checks to prevent the error
              if (twitterData.analytics && twitterData.analytics.engagement && twitterData.analytics.engagement.topTweets) {
                topTweetsText = twitterData.analytics.engagement.topTweets
                  .map((tweet) => tweet.text)
                  .join("\n");
                logger.info(`Successfully extracted top tweets text (${twitterData.analytics.engagement.topTweets.length} tweets)`);
              } else {
                // Create fallback for missing engagement data
                logger.warn(`Missing analytics.engagement.topTweets data structure. Creating fallback.`);
                // Use the most recent tweets as a fallback for top tweets if analytics data is incomplete
                topTweetsText = recentTweetsText;
              }
            }

            logger.info(`Character generation inputs - topTweetsText length: ${topTweetsText.length}, recentTweetsText length: ${recentTweetsText.length}`);

            const virtualsCharacter =
              await characterGenerator.generateCharacterCard(
                username || "website_user",
                twitterData?.profile || { name: "Website User" },
                topTweetsText,
                recentTweetsText,
                websiteContents,
                {
                  onAgentComplete: (agentName, completed, total, error) => {
                    updateAgentProgress();
                    logger.info(
                      `Agent ${agentName} completed (${completed}/${total})${
                        error ? " with error" : ""
                      }`
                    );
                  },
                }
              );

            logger.info("Processing character data");
            characterData = characterGenerator.processCharacterData(
              virtualsCharacter,
              twitterData?.tweets || [],
              websiteContents
            );

            updateAgentProgress();

            logger.info("Transforming character data to match frontend format");
            transformedCharacterData =
              transformCharacterDataForFrontend(characterData);

            updateAgentProgress();
          } catch (error) {
            logger.error(`Character generation failed: ${error.message}`);
            logger.error(`Error stack: ${error.stack}`);

            // Log additional context
            if (twitterData) {
              logger.info(`Twitter data context: tweets: ${twitterData.tweets.length}, analytics: ${JSON.stringify(Object.keys(twitterData.analytics || {}))}`);
            }
          }
        } else {
          logger.warn("No data available to generate character");
        }

        job.progress(100);
        logger.success("Scraping job completed successfully - Progress: 100%");

        return {
          status: "success",
          data: {
            character: transformedCharacterData,
            tweets: twitterData?.tweets.slice(0, 1000) || [],
            analytics: twitterData?.analytics || null,
            websiteData: websiteContents,
            stats: {
              ...(twitterData?.stats || {}),
              websitesScraped: websiteContents ? websiteContents.length : 0,
              websitesTotal: websites.length,
              jobExecutionTime: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
            },
          },
        };
      };

      try {
        const result = await Promise.race([jobPromise(), timeoutPromise]);
        return result;
      } catch (error) {
        throw error;
      }
    } catch (error) {
      logger.error("Scraping failed", error);
      const jobDuration = (Date.now() - startTime) / 1000;

      if (error.message && error.message.includes("Authentication failed")) {
        logger.error(
          `Job failed due to authentication failures after ${jobDuration.toFixed(2)}s`
        );
        return {
          status: "error",
          message:
            "Twitter authentication failed. Please check your credentials and try again.",
          error: {
            code: "AUTH_FAILED",
            details: error.message,
          },
        };
      }

      if (error.message && error.message.includes("Job timeout")) {
        logger.error(`Job timed out after ${jobDuration.toFixed(2)}s`);
        return {
          status: "error",
          message: "Scraping job timed out. Please try again.",
          error: {
            code: "TIMEOUT",
            details: error.message,
          },
        };
      }

      return {
        status: "error",
        message: `Scraping failed: ${error.message}`,
        error: {
          code: "PROCESSING_ERROR",
          details: error.message,
        },
      };
    }
  }
);

// Process rate limit queue
rateLimitQueue.process(config.queue.limits.maxConcurrent, async (job) => {
  const { username, websites, retryCount } = job.data;

  // If we've retried too many times, move to fallback
  if (retryCount >= config.twitter.maxRetries) {
    try {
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
    } catch (error) {
      logger.error(`Failed to add job to fallback queue: ${error.message}`);
      throw new Error(
        `Max retries exceeded and fallback failed: ${error.message}`
      );
    }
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
    try {
      await rateLimitQueue.add({
        ...job.data,
        retryCount: retryCount + 1,
        lastError: error.message,
        timestamp: Date.now(),
      });
    } catch (addError) {
      logger.error(`Failed to requeue rate limited job: ${addError.message}`);
      throw new Error(
        `Failed to handle rate limit: ${error.message}, requeue failed: ${addError.message}`
      );
    }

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
    logger.error(
      `Fallback processing failed for ${username}: ${error.message}`
    );
    throw new Error(`Fallback scraping failed: ${error.message}`);
  }
});

/**
 * Transforms character data from the internal format to the format expected by the frontend
 * @param {Object} characterData - The character data from our internal system
 * @returns {Object} - Transformed character data matching frontend expectations
 */
function transformCharacterDataForFrontend(characterData) {
  try {
    logger.info("Starting data transformation");

    if (!characterData) {
      logger.error(
        "Character data is null or undefined, returning empty object"
      );
      return {
        name: "",
        bio: [],
        lore: [],
        knowledge: [],
        messageExamples: [],
        adjectives: [],
        topics: [],
        style: { all: [], chat: [], post: [] },
        postExamples: [],
        plugins: [],
        clients: [],
      };
    }

    // Make a deep copy to avoid modifying the original
    const output = JSON.parse(JSON.stringify(characterData));

    const extractTopics = () => {
      const topics = [];

      for (let i = 0; i < 1000; i++) {
        if (characterData[i] !== undefined) {
          topics.push(characterData[i]);
          delete output[i];
        }
      }

      Object.keys(output).forEach((key) => {
        if (!isNaN(parseInt(key)) && parseInt(key).toString() === key) {
          if (typeof output[key] === "string") {
            topics.push(output[key]);
          }
          delete output[key];
        }
      });

      if (topics.length > 0) {
        logger.info(`Found ${topics.length} topics from numbered keys`);
        output.topics = topics;
      }
    };

    const normalizeStyle = () => {
      if (!output.style || typeof output.style !== "object") {
        output.style = { all: [], chat: [], post: [] };
      }

      output.style.all = Array.isArray(output.style.all)
        ? output.style.all
        : [];
      output.style.chat = Array.isArray(output.style.chat)
        ? output.style.chat
        : [];
      output.style.post = Array.isArray(output.style.post)
        ? output.style.post
        : [];

      const styleMapping = {
        Bat: "chat",
        Chat: "chat",
        Post: "post",
      };

      Object.entries(styleMapping).forEach(([wrongName, correctName]) => {
        if (output.style[wrongName] && Array.isArray(output.style[wrongName])) {
          logger.info(
            `Found '${wrongName}' property instead of '${correctName}', fixing...`
          );
          output.style[correctName] = output.style[wrongName];
          delete output.style[wrongName];
        }
      });

      ["all", "chat", "post"].forEach((key) => {
        if (output.style[key].length === 0) {
          logger.info(`Style.${key} is empty`);
        }
      });
    };

    const processMessageExamples = () => {
      if (output.messageExamples) {
        if (Array.isArray(output.messageExamples)) {
          logger.info(
            `Transforming ${output.messageExamples.length} message examples`
          );

          output.messageExamples = output.messageExamples.map(
            (example, index) => {
              if (typeof example === "string") {
                return {
                  user:
                    index % 2 === 0
                      ? "community_member"
                      : characterData.name || "user",
                  content: example,
                };
              } else if (typeof example === "object" && example !== null) {
                let content = example.content || example.message || "";
                if (content) {
                  content = content
                    .replace(/(?<!\\)["']/g, "")
                    .replace(/\\"/g, "")
                    .trim();
                }

                return {
                  user: example.user || "",
                  content,
                };
              }

              return { user: "", content: "" };
            }
          );
        } else {
          logger.warn(
            "messageExamples is not an array, setting to empty array"
          );
          output.messageExamples = [];
        }
      } else {
        logger.warn("messageExamples is missing, setting to empty array");
        output.messageExamples = [];
      }
    };

    const ensureRequiredArrays = () => {
      const requiredArrays = [
        "bio",
        "lore",
        "knowledge",
        "adjectives",
        "topics",
        "postExamples",
      ];

      requiredArrays.forEach((field) => {
        if (!output[field] || !Array.isArray(output[field])) {
          logger.warn(
            `${field} is missing or not an array, creating empty array`
          );
          output[field] = [];
        }
      });
    };

    const processPeopleArray = () => {
      if (!output.people || !Array.isArray(output.people)) {
        logger.warn(
          "People array is missing or not an array, creating empty array"
        );
        output.people = [];
      } else {
        output.people = output.people.filter((entry) => {
          const trimmed = typeof entry === "string" ? entry.trim() : "";
          return (
            trimmed !== "" && trimmed !== "," && !trimmed.match(/^[\s,]*$/)
          );
        });
        logger.info(`Final people array length: ${output.people.length}`);
      }
    };

    const setRequiredFields = () => {
      output.name = output.name || "";
      output.plugins = output.plugins || [];
      output.clients = output.clients || [];
    };

    const cleanupStrayFields = () => {
      ["all", "chat", "post"].forEach((field) => {
        if (output[field]) {
          logger.warn(`Top-level '${field}' array still found, removing`);
          delete output[field];
        }
      });
    };

    extractTopics();
    normalizeStyle();
    processMessageExamples();
    ensureRequiredArrays();
    processPeopleArray();
    setRequiredFields();
    cleanupStrayFields();

    logger.info("Data transformation completed");
    return output;
  } catch (error) {
    logger.error(`Error transforming character data: ${error.message}`);
    return {
      name: characterData?.name || "",
      bio: [],
      lore: [],
      knowledge: [],
      messageExamples: [],
      adjectives: [],
      topics: [],
      style: {
        all: [],
        chat: [],
        post: [],
      },
      postExamples: [],
      plugins: [],
      clients: [],
    };
  }
}
