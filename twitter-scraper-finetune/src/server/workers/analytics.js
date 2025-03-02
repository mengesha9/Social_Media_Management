import { analyticsQueue } from "../queues/index.js";
import { config } from "../config/index.js";
import TwitterPipeline from "../../twitter/TwitterPipeline.js";
import { AgentLogger } from "../../agents/utils/logger.js";

const logger = new AgentLogger("AnalyticsWorker");

// Process analytics jobs
analyticsQueue.process(
  "analyze",
  config.queue.limits.maxConcurrent,
  async (job) => {
    const { username, timeRange, startDate, endDate } = job.data;

    try {
      logger.start(`Starting analytics process for ${username}`);
      logger.info(`Job data received: ${JSON.stringify(job.data, null, 2)}`);
      logger.info(`Analyzing data from ${startDate} to ${endDate}`);

      // Initialize Twitter pipeline with progress callback and date range
      const pipeline = new TwitterPipeline(username, {
        inMemoryMode: true,
        onProgress: (progress) => {
          job.progress(progress);
        },
        dateRange: {
          start: startDate,
          end: endDate,
        },
        maxTweets: 1000, // Reasonable limit for time-based analysis
      });

      // Update job progress for initialization
      job.progress(5);

      // Run Twitter pipeline
      logger.info(
        "Starting Twitter data collection within specified date range"
      );
      const { tweets, analytics } = await pipeline.run();
      logger.success(
        `Twitter data collection completed - ${tweets.length} tweets collected`
      );

      // Calculate time-based metrics
      const timeBasedMetrics = {
        totalTweets: tweets.length,
        engagement: {
          likes: tweets.reduce(
            (sum, tweet) => sum + (tweet.favorite_count || tweet.likes || 0),
            0
          ),
          retweets: tweets.reduce(
            (sum, tweet) =>
              sum + (tweet.retweet_count || tweet.retweetCount || 0),
            0
          ),
          replies: tweets.reduce(
            (sum, tweet) => sum + (tweet.reply_count || tweet.replies || 0),
            0
          ),
        },
        averageEngagement: {
          likesPerTweet: 0,
          retweetsPerTweet: 0,
          repliesPerTweet: 0,
        },
        topTweets: tweets
          .sort(
            (a, b) =>
              (b.favorite_count || b.likes || 0) +
              (b.retweet_count || b.retweetCount || 0) -
              ((a.favorite_count || a.likes || 0) +
                (a.retweet_count || a.retweetCount || 0))
          )
          .slice(0, 5)
          .map((tweet) => ({
            text: tweet.text,
            created_at: tweet.created_at || tweet.createdAt,
            likes: tweet.favorite_count || tweet.likes || 0,
            retweets: tweet.retweet_count || tweet.retweetCount || 0,
            replies: tweet.reply_count || tweet.replies || 0,
            url: `https://twitter.com/${username}/status/${
              tweet.id_str || tweet.id
            }`,
          })),
        activityByDay: {},
        activityByHour: {},
        hashtagUsage: {},
        mentionedUsers: {},
        mediaStats: {
          images: 0,
          videos: 0,
          links: 0,
        },
      };

      // Calculate averages
      if (timeBasedMetrics.totalTweets > 0) {
        timeBasedMetrics.averageEngagement = {
          likesPerTweet:
            timeBasedMetrics.engagement.likes / timeBasedMetrics.totalTweets,
          retweetsPerTweet:
            timeBasedMetrics.engagement.retweets / timeBasedMetrics.totalTweets,
          repliesPerTweet:
            timeBasedMetrics.engagement.replies / timeBasedMetrics.totalTweets,
        };
      }

      // Process activity patterns
      tweets.forEach((tweet) => {
        const date = new Date(tweet.created_at);
        const day = date.toLocaleDateString("en-US", { weekday: "long" });
        const hour = date.getHours();

        // Activity by day
        timeBasedMetrics.activityByDay[day] =
          (timeBasedMetrics.activityByDay[day] || 0) + 1;

        // Activity by hour
        timeBasedMetrics.activityByHour[hour] =
          (timeBasedMetrics.activityByHour[hour] || 0) + 1;

        // Process hashtags
        tweet.entities?.hashtags?.forEach((hashtag) => {
          const tag = hashtag.text.toLowerCase();
          timeBasedMetrics.hashtagUsage[tag] =
            (timeBasedMetrics.hashtagUsage[tag] || 0) + 1;
        });

        // Process mentions
        tweet.entities?.user_mentions?.forEach((mention) => {
          const username = mention.screen_name;
          timeBasedMetrics.mentionedUsers[username] =
            (timeBasedMetrics.mentionedUsers[username] || 0) + 1;
        });

        // Process media
        if (tweet.entities?.media?.length > 0) {
          tweet.entities.media.forEach((media) => {
            if (media.type === "photo") timeBasedMetrics.mediaStats.images++;
            if (media.type === "video") timeBasedMetrics.mediaStats.videos++;
          });
        }

        // Process links
        if (tweet.entities?.urls?.length > 0) {
          timeBasedMetrics.mediaStats.links += tweet.entities.urls.length;
        }
      });

      // Sort hashtags and mentions by frequency
      timeBasedMetrics.hashtagUsage = Object.entries(
        timeBasedMetrics.hashtagUsage
      )
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .reduce((obj, [k, v]) => ({ ...obj, [k]: v }), {});

      timeBasedMetrics.mentionedUsers = Object.entries(
        timeBasedMetrics.mentionedUsers
      )
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .reduce((obj, [k, v]) => ({ ...obj, [k]: v }), {});

      // Update final progress
      job.progress(100);

      // Return comprehensive results
      logger.success("Analytics processing completed successfully");
      return {
        status: "success",
        data: {
          timeRange: {
            start: startDate,
            end: endDate,
            duration: timeRange,
          },
          metrics: timeBasedMetrics,
          profile: pipeline.profile,
          stats: {
            processingTime: `${(
              (Date.now() - new Date(startDate).getTime()) /
              1000
            ).toFixed(1)}s`,
            totalTweetsAnalyzed: tweets.length,
            dateRange: {
              start: startDate,
              end: endDate,
            },
          },
        },
      };
    } catch (error) {
      logger.error("Analytics processing failed", error);
      throw error;
    }
  }
);
