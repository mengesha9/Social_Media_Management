import inquirer from "inquirer";
import chalk from "chalk";
import { format } from "date-fns";
import path from "path";
import fs from "fs/promises";

// Imported Files
import Logger from "./Logger.js";
import DataOrganizer from "./DataOrganizer.js";
import TweetFilter from "./TweetFilter.js";

// agent-twitter-client
import { Scraper, SearchMode } from "agent-twitter-client";

// Puppeteer
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import AdblockerPlugin from "puppeteer-extra-plugin-adblocker";
import { Cluster } from "puppeteer-cluster";

// Configure puppeteer stealth once
puppeteer.use(StealthPlugin());
puppeteer.use(AdblockerPlugin({ blockTrackers: true }));

class TwitterPipeline {
  constructor(username, options = {}) {
    this.username = username;
    this.inMemoryMode = options.inMemoryMode || false;
    this.onProgress = options.onProgress || (() => {});
    this.dateRange = options.dateRange || null;
    this.maxTweets =
      options.maxTweets || parseInt(process.env.MAX_TWEETS) || 500;
    this.profile = null;

    if (!this.inMemoryMode) {
      this.dataOrganizer = new DataOrganizer("pipeline", username);
      this.paths = this.dataOrganizer.getPaths();
      // Update cookie path to be in top-level cookies directory
      this.paths.cookies = path.join(
        process.cwd(),
        "cookies",
        `${process.env.TWITTER_USERNAME}_cookies.json`
      );
    }

    this.tweetFilter = new TweetFilter();

    // Enhanced configuration with fallback handling
    this.config = {
      twitter: {
        maxTweets: parseInt(process.env.MAX_TWEETS) || 500,
        maxRetries: 2,
        retryDelay: parseInt(process.env.RETRY_DELAY) || 5000,
        minDelayBetweenRequests: parseInt(process.env.MIN_DELAY) || 1000,
        maxDelayBetweenRequests: parseInt(process.env.MAX_DELAY) || 3000,
        rateLimitThreshold: 3, // Number of rate limits before considering fallback
      },
      fallback: {
        enabled: true,
        sessionDuration: 8 * 60 * 1000, // 8 minutes
        viewport: {
          width: 1366,
          height: 768,
          deviceScaleFactor: 1,
          hasTouch: false,
          isLandscape: true,
        },
      },
    };

    this.scraper = new Scraper();
    this.cluster = null;

    // Enhanced statistics tracking
    this.stats = {
      requestCount: 0,
      rateLimitHits: 0,
      retriesCount: 0,
      uniqueTweets: 0,
      fallbackCount: 0,
      startTime: Date.now(),
      oldestTweetDate: null,
      newestTweetDate: null,
      fallbackUsed: false,
    };
  }

  async initializeFallback() {
    if (!this.cluster) {
      this.cluster = await Cluster.launch({
        puppeteer,
        maxConcurrency: 1, // Single instance for consistency
        timeout: 30000,
        puppeteerOptions: {
          headless: "new",
          args: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-blink-features=AutomationControlled",
          ],
        },
      });

      this.cluster.on("taskerror", async (err) => {
        Logger.warn(`Fallback error: ${err.message}`);
        this.stats.retriesCount++;
      });
    }
  }

  async setupFallbackPage(page) {
    await page.setViewport(this.config.fallback.viewport);

    // Basic evasion only - maintain consistency
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, "webdriver", { get: () => undefined });
    });
  }

  async validateEnvironment() {
    Logger.startSpinner("Validating environment");
    const hasCookies =
      process.env.TWITTER_COOKIES && process.env.TWITTER_COOKIES.trim() !== "";

    // If no cookies, check for username and password
    if (!hasCookies) {
      const required = ["TWITTER_USERNAME", "TWITTER_PASSWORD"];
      const missing = required.filter((var_) => !process.env[var_]);

      if (missing.length > 0) {
        Logger.stopSpinner(false);
        Logger.error("Missing required environment variables:");
        missing.forEach((var_) => Logger.error(`- ${var_}`));
        Logger.error(
          "Either provide TWITTER_COOKIES or both TWITTER_USERNAME and TWITTER_PASSWORD"
        );
        console.log("\n📝 Create a .env file with your Twitter credentials:");
        console.log(`TWITTER_USERNAME=your_username`);
        console.log(`TWITTER_PASSWORD=your_password`);
        console.log(`TWITTER_COOKIES=your_cookies_json_string`);
        process.exit(1);
      }
    } else {
      Logger.info("Using cookies from environment variable for authentication");
    }

    Logger.stopSpinner();
  }

  async loadCookies() {
    try {
      // First try to load cookies from environment variable
      if (
        process.env.TWITTER_COOKIES &&
        process.env.TWITTER_COOKIES.trim() !== ""
      ) {
        try {
          // Parse the cookies from the environment variable
          let cookiesString = process.env.TWITTER_COOKIES;

          // Remove any extra quotes at the beginning and end
          if (cookiesString.startsWith('"') && cookiesString.endsWith('"')) {
            cookiesString = cookiesString.slice(1, -1);
          }

          // Replace escaped quotes with actual quotes
          cookiesString = cookiesString.replace(/\\"/g, '"');

          let cookiesArray = JSON.parse(cookiesString);

          // Convert x.com domains to twitter.com for compatibility
          cookiesArray = cookiesArray.map((cookie) => {
            if (cookie.domain && cookie.domain.includes("x.com")) {
              cookie.domain = cookie.domain.replace("x.com", "twitter.com");
            }
            return cookie;
          });

          // Format cookies as simple strings (name=value)
          const cookieStrings = cookiesArray.map(
            (cookie) => `${cookie.name}=${cookie.value}`
          );

          // Set the cookies
          await this.scraper.setCookies(cookieStrings);

          Logger.success(
            "✅ Successfully loaded cookies from environment variable"
          );
          return true;
        } catch (error) {
          Logger.warn(
            `Failed to parse cookies from environment variable: ${error.message}`
          );
        }
      }

      // Fall back to loading from file
      if (
        this.paths &&
        this.paths.cookies &&
        (await fs.access(this.paths.cookies).catch(() => false))
      ) {
        try {
          const cookiesData = await fs.readFile(this.paths.cookies, "utf-8");
          const cookiesArray = JSON.parse(cookiesData);

          // Format cookies as simple strings (name=value)
          const cookieStrings = cookiesArray.map(
            (cookie) => `${cookie.name}=${cookie.value}`
          );

          // Set the cookies
          await this.scraper.setCookies(cookieStrings);

          Logger.success("✅ Successfully loaded cookies from file");
          return true;
        } catch (error) {
          Logger.warn(`Failed to parse cookies from file: ${error.message}`);
        }
      }
    } catch (error) {
      Logger.warn(`Failed to load cookies: ${error.message}`);
    }
    return false;
  }

  async saveCookies() {
    try {
      // Check if scraper and getCookies method exist
      if (!this.scraper || typeof this.scraper.getCookies !== "function") {
        Logger.warn("getCookies method not available on scraper object");
        return;
      }

      // Check if paths is defined
      if (!this.paths || !this.paths.cookies) {
        Logger.warn("Cookie path not defined, cannot save cookies");
        return;
      }

      const cookies = await this.scraper.getCookies();

      // Check if cookies exist and are valid
      if (!cookies || !Array.isArray(cookies)) {
        Logger.warn("No valid cookies to save");
        return;
      }

      // Create cookies directory if it doesn't exist
      await fs.mkdir(path.dirname(this.paths.cookies), { recursive: true });
      await fs.writeFile(this.paths.cookies, JSON.stringify(cookies));
      Logger.success("Saved authentication cookies");
    } catch (error) {
      Logger.warn(`Failed to save cookies: ${error.message}`);
    }
  }

  async initializeScraper() {
    Logger.startSpinner("Initializing Twitter scraper");
    let retryCount = 0;

    Logger.info(
      `Authentication max retries configured: ${this.config.twitter.maxRetries}`
    );

    // Try loading cookies first (from env or file)
    if (await this.loadCookies()) {
      try {
        if (await this.scraper.isLoggedIn()) {
          Logger.success("✅ Successfully authenticated with cookies");
          Logger.stopSpinner();
          this.onProgress(25);
          return true;
        }
      } catch (error) {
        Logger.warn(`Cookie authentication failed: ${error.message}`);
        Logger.warn("Attempting fresh login");
      }
    }

    // If cookies didn't work or aren't available, try username/password login
    // Verify all required credentials are present
    const username = process.env.TWITTER_USERNAME;
    const password = process.env.TWITTER_PASSWORD;
    const email = process.env.TWITTER_EMAIL;

    if (!username || !password || !email) {
      Logger.error(
        "Missing required credentials. Need username, password, AND email for fresh login"
      );
      Logger.stopSpinner(false);
      return false;
    }

    // Attempt login with email verification
    while (retryCount < this.config.twitter.maxRetries) {
      try {
        // Add random delay before login attempt
        await this.randomDelay(5000, 10000);

        // Always use email in login attempt
        await this.scraper.login(username, password, email);

        // Verify login success
        const isLoggedIn = await this.scraper.isLoggedIn();
        if (isLoggedIn) {
          await this.saveCookies();
          Logger.success("✅ Successfully authenticated with Twitter");
          Logger.stopSpinner();
          this.onProgress(25);
          return true;
        } else {
          throw new Error("Login verification failed");
        }
      } catch (error) {
        if (retryCount + 1 >= this.config.twitter.maxRetries) {
          Logger.error(
            `Authentication attempt ${retryCount + 1} failed, reached max retries`
          );
          Logger.stopSpinner(false);
          throw new Error(
            `Authentication failed after ${retryCount + 1} attempts - max retries reached`
          );
        }

        retryCount++;
        Logger.warn(
          `⚠️  Authentication attempt ${retryCount} failed: ${error.message}`
        );

        if (retryCount >= this.config.twitter.maxRetries) {
          Logger.stopSpinner(false);
          Logger.error(
            `Authentication failed after ${retryCount} attempts - aborting job`
          );
          throw new Error(`Authentication failed after ${retryCount} attempts`);
        }

        // Exponential backoff with jitter
        const baseDelay =
          this.config.twitter.retryDelay * Math.pow(2, retryCount - 1);
        const maxJitter = baseDelay * 0.2; // 20% jitter
        const jitter = Math.floor(Math.random() * maxJitter);
        await this.randomDelay(baseDelay + jitter, baseDelay + jitter + 5000);
      }
    }
    return false;
  }

  async randomDelay(min, max) {
    // Gaussian distribution for more natural delays
    const gaussianRand = () => {
      let rand = 0;
      for (let i = 0; i < 6; i++) rand += Math.random();
      return rand / 6;
    };

    const delay = Math.floor(min + gaussianRand() * (max - min));
    Logger.info(`Waiting ${(delay / 1000).toFixed(1)} seconds...`);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }

  async handleRateLimit(retryCount = 1) {
    this.stats.rateLimitHits++;
    const baseDelay = 60000; // 1 minute
    const maxDelay = 15 * 60 * 1000; // 15 minutes

    // Exponential backoff with small jitter
    const exponentialDelay = baseDelay * Math.pow(2, retryCount - 1);
    const jitter = Math.random() * 0.1 * exponentialDelay; // 10% jitter
    const delay = Math.min(exponentialDelay + jitter, maxDelay);

    Logger.warn(
      `⚠️  Rate limit hit - waiting ${
        delay / 1000
      } seconds (attempt ${retryCount})`
    );

    await this.randomDelay(delay, delay * 1.1);
  }

  processTweetData(tweet) {
    try {
      if (!tweet || !tweet.id) return null;

      let timestamp = tweet.timestamp;
      if (!timestamp) {
        timestamp = tweet.timeParsed?.getTime();
      }

      if (!timestamp) return null;

      if (timestamp < 1e12) timestamp *= 1000;

      if (isNaN(timestamp) || timestamp <= 0) {
        Logger.warn(`⚠️  Invalid timestamp for tweet ${tweet.id}`);
        return null;
      }

      const tweetDate = new Date(timestamp);
      if (
        !this.stats.oldestTweetDate ||
        tweetDate < this.stats.oldestTweetDate
      ) {
        this.stats.oldestTweetDate = tweetDate;
      }
      if (
        !this.stats.newestTweetDate ||
        tweetDate > this.stats.newestTweetDate
      ) {
        this.stats.newestTweetDate = tweetDate;
      }

      const likes = tweet.favorite_count || tweet.likes || 0;
      const retweets = tweet.retweet_count || tweet.retweets || 0;
      const replies = tweet.reply_count || tweet.replies || 0;

      return {
        id: tweet.id,
        text: tweet.text,
        username: tweet.username || this.username,
        timestamp,
        createdAt: new Date(timestamp).toISOString(),
        isReply: Boolean(tweet.isReply),
        isRetweet: Boolean(tweet.isRetweet),
        likes,
        retweets,
        replies,
        photos: tweet.photos || [],
        videos: tweet.videos || [],
        urls: tweet.urls || [],
        permanentUrl: tweet.permanentUrl,
        quotedStatusId: tweet.quotedStatusId,
        inReplyToStatusId: tweet.inReplyToStatusId,
        hashtags: tweet.hashtags || [],
      };
    } catch (error) {
      Logger.warn(`⚠️  Error processing tweet ${tweet?.id}: ${error.message}`);
      return null;
    }
  }

  async collectWithFallback(searchQuery) {
    if (!this.cluster) {
      await this.initializeFallback();
    }

    const tweets = new Set();
    let sessionStartTime = Date.now();

    const fallbackTask = async ({ page }) => {
      await this.setupFallbackPage(page);

      try {
        // Login with minimal interaction
        await page.goto("https://twitter.com/login", {
          waitUntil: "networkidle0",
          timeout: 30000,
        });

        await page.type(
          'input[autocomplete="username"]',
          process.env.TWITTER_USERNAME
        );
        await this.randomDelay(500, 1000);
        await page.click('div[role="button"]:not([aria-label])');
        await this.randomDelay(500, 1000);
        await page.type('input[type="password"]', process.env.TWITTER_PASSWORD);
        await this.randomDelay(500, 1000);
        await page.click('div[role="button"][data-testid="LoginButton"]');
        await page.waitForNavigation({ waitUntil: "networkidle0" });

        // Go directly to search
        await page.goto(
          `https://twitter.com/search?q=${encodeURIComponent(
            searchQuery
          )}&f=live`
        );
        await this.randomDelay(1000, 2000);

        let lastTweetCount = 0;
        let unchangedCount = 0;

        while (
          unchangedCount < 3 &&
          Date.now() - sessionStartTime < this.config.fallback.sessionDuration
        ) {
          await page.evaluate(() => {
            window.scrollBy(0, 500);
          });

          await this.randomDelay(1000, 2000);

          const newTweets = await page.evaluate(() => {
            const tweetElements = Array.from(
              document.querySelectorAll('article[data-testid="tweet"]')
            );
            return tweetElements
              .map((tweet) => {
                try {
                  return {
                    id: tweet.getAttribute("data-tweet-id"),
                    text: tweet.querySelector("div[lang]")?.textContent || "",
                    timestamp: tweet
                      .querySelector("time")
                      ?.getAttribute("datetime"),
                    metrics: Array.from(
                      tweet.querySelectorAll('span[data-testid$="count"]')
                    ).map((m) => m.textContent),
                  };
                } catch (e) {
                  return null;
                }
              })
              .filter((t) => t && t.id);
          });

          for (const tweet of newTweets) {
            if (!tweets.has(tweet.id)) {
              tweets.add(tweet);
              this.stats.fallbackCount++;
            }
          }

          if (tweets.size === lastTweetCount) {
            unchangedCount++;
          } else {
            unchangedCount = 0;
            lastTweetCount = tweets.size;
          }
        }
      } catch (error) {
        Logger.warn(`Fallback collection error: ${error.message}`);
        throw error;
      }
    };

    await this.cluster.task(fallbackTask);
    await this.cluster.queue({});

    return Array.from(tweets);
  }

  async collectTweets(scraper) {
    try {
      this.profile = await scraper.getProfile(this.username);
      const totalExpectedTweets = this.profile.tweetsCount;

      Logger.info(
        `📊 Found ${chalk.bold(
          totalExpectedTweets.toLocaleString()
        )} total tweets for @${this.username}`
      );

      const allTweets = new Map();
      let previousCount = 0;
      let stagnantBatches = 0;
      const MAX_STAGNANT_BATCHES = 2;

      const maxTweetsToCollect = Math.min(
        this.maxTweets || 1000,
        parseInt(process.env.MAX_TWEETS) || 1000
      );

      const tweetsPerProgressIncrement = 100;
      const progressPerIncrement = 5;

      let currentProgress = 25;

      // Build search query with date range if specified
      let searchQuery = `from:${this.username}`;
      if (this.dateRange) {
        const startDate = new Date(this.dateRange.start);
        const endDate = new Date(this.dateRange.end);
        searchQuery += ` since:${startDate.getFullYear()}-${String(
          startDate.getMonth() + 1
        ).padStart(2, "0")}-${String(startDate.getDate()).padStart(2, "0")}`;
        searchQuery += ` until:${endDate.getFullYear()}-${String(
          endDate.getMonth() + 1
        ).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`;
        Logger.info(`Using date-filtered search query: ${searchQuery}`);
      }

      // Try main collection with date range
      try {
        const searchResults = scraper.searchTweets(
          searchQuery,
          maxTweetsToCollect,
          SearchMode.Latest
        );

        Logger.info(`Will collect up to ${maxTweetsToCollect} tweets`);

        for await (const tweet of searchResults) {
          if (tweet && !allTweets.has(tweet.id)) {
            const processedTweet = this.processTweetData(tweet);
            if (processedTweet) {
              allTweets.set(tweet.id, processedTweet);

              if (allTweets.size % tweetsPerProgressIncrement === 0) {
                const newProgressIncrement =
                  Math.floor(allTweets.size / tweetsPerProgressIncrement) *
                  progressPerIncrement;

                currentProgress = Math.min(25 + newProgressIncrement, 95);

                this.onProgress(currentProgress);

                const completion = Math.min(
                  Math.round((allTweets.size / maxTweetsToCollect) * 100),
                  99
                );

                Logger.info(
                  `📊 Progress: ${allTweets.size.toLocaleString()} unique tweets (${completion}%, progress: ${currentProgress}%)`
                );

                if (allTweets.size === previousCount) {
                  stagnantBatches++;
                  if (stagnantBatches >= MAX_STAGNANT_BATCHES) {
                    Logger.info(
                      "📝 Collection rate has stagnated, checking fallback..."
                    );
                    break;
                  }
                } else {
                  stagnantBatches = 0;
                }
                previousCount = allTweets.size;
              }

              if (allTweets.size >= maxTweetsToCollect) {
                Logger.info(
                  `Reached maximum tweet collection limit of ${maxTweetsToCollect}`
                );
                break;
              }
            }
          }
        }

        this.onProgress(95);
      } catch (error) {
        Logger.error("Error during tweet collection:", error);
        throw error;
      }

      return Array.from(allTweets.values());
    } catch (error) {
      Logger.error("Failed to collect tweets:", error);
      throw error;
    }
  }

  async showSampleTweets(tweets) {
    const { showSample } = await inquirer.prompt([
      {
        type: "confirm",
        name: "showSample",
        message: "Would you like to see a sample of collected tweets?",
        default: true,
      },
    ]);

    if (showSample) {
      Logger.info("\n🌟 Sample Tweets (Most Engaging):");

      const sortedTweets = tweets
        .filter((tweet) => !tweet.isRetweet)
        .sort((a, b) => b.likes + b.retweetCount - (a.likes + a.retweetCount))
        .slice(0, 5);

      sortedTweets.forEach((tweet, i) => {
        console.log(
          chalk.cyan(
            `\n${i + 1}. [${format(new Date(tweet.timestamp), "yyyy-MM-dd")}]`
          )
        );
        console.log(chalk.white(tweet.text));
        console.log(
          chalk.gray(
            `❤️ ${tweet.likes.toLocaleString()} | 🔄 ${tweet.retweetCount.toLocaleString()} | 💬 ${tweet.replies.toLocaleString()}`
          )
        );
        console.log(chalk.gray(`🔗 ${tweet.permanentUrl}`));
      });
    }
  }

  async getProfile() {
    const profile = await this.scraper.getProfile(this.username);
    return profile;
  }

  async run() {
    const startTime = Date.now();

    console.log("\n" + chalk.bold.blue("🐦 Twitter Data Collection Pipeline"));
    console.log(
      chalk.bold(`Target Account: ${chalk.cyan("@" + this.username)}\n`)
    );

    try {
      await this.validateEnvironment();

      // Initialize main scraper
      const scraperInitialized = await this.initializeScraper();
      if (!scraperInitialized && !this.config.fallback.enabled) {
        throw new Error(
          "Failed to initialize scraper and fallback is disabled"
        );
      }

      // Start collection
      Logger.startSpinner(`Collecting tweets from @${this.username}`);
      const allTweets = await this.collectTweets(this.scraper);
      Logger.stopSpinner();

      if (allTweets.length === 0) {
        Logger.warn("⚠️  No tweets collected");
        return { tweets: [], analytics: null };
      }

      // Generate analytics
      const analytics = this.generateAnalytics(allTweets);

      // If not in memory mode, save to files
      if (!this.inMemoryMode) {
        Logger.startSpinner("Processing and saving data");
        await this.dataOrganizer.saveTweets(allTweets);
        Logger.stopSpinner();
      }

      // Calculate final statistics
      const duration = ((Date.now() - startTime) / 1000).toFixed(1);
      const tweetsPerMinute = (allTweets.length / (duration / 60)).toFixed(1);
      const successRate = (
        (allTweets.length /
          (this.stats.requestCount + this.stats.fallbackCount)) *
        100
      ).toFixed(1);

      // Update stats
      this.stats = {
        ...this.stats,
        duration,
        tweetsPerMinute,
        successRate,
      };

      return {
        tweets: allTweets,
        analytics,
      };
    } catch (error) {
      Logger.error(`Failed to collect tweets: ${error.message}`);
      this.onProgress(95);
      throw error;
    }
  }

  generateAnalytics(tweets) {
    Logger.info(`Generating analytics for ${tweets.length} tweets`);

    // Guard against empty tweets array
    if (!tweets || tweets.length === 0) {
      Logger.warn("⚠️ No tweets available for analytics generation - returning default empty structure");
      return {
        totalTweets: 0,
        directTweets: 0,
        replies: 0,
        retweets: 0,
        engagement: {
          totalLikes: 0,
          totalRetweetCount: 0,
          totalReplies: 0,
          averageLikes: "0.00",
          topTweets: [], // Ensure this is always an array
        },
        timeRange: {
          start: "N/A",
          end: "N/A",
        },
        contentTypes: {
          withImages: 0,
          withVideos: 0,
          withLinks: 0,
          textOnly: 0,
        },
      };
    }

    Logger.info(`Tweet sample for analytics: ${JSON.stringify(tweets[0] ? {
      id: tweets[0].id,
      timestamp: tweets[0].timestamp,
      isRetweet: tweets[0].isRetweet,
      likes: tweets[0].likes,
      properties: Object.keys(tweets[0])
    } : 'No tweets')}`);

    const directTweets = tweets.filter((t) => !t.isReply && !t.isRetweet);
    const replies = tweets.filter((t) => t.isReply);
    const retweets = tweets.filter((t) => t.isRetweet);
    
    Logger.info(`Tweet categories - direct: ${directTweets.length}, replies: ${replies.length}, retweets: ${retweets.length}`);

    // Filter tweets for engagement analysis (non-retweets)
    const tweetsForEngagement = tweets.filter((t) => !t.isRetweet);
    Logger.info(`Tweets for engagement analysis: ${tweetsForEngagement.length}`);

    // Log engagement metrics for debugging
    const totalLikes = tweetsForEngagement.reduce(
      (sum, t) => sum + (t.likes || 0),
      0
    );
    const totalRetweets = tweetsForEngagement.reduce(
      (sum, t) => sum + (t.retweetCount || 0),
      0
    );
    const totalReplies = tweetsForEngagement.reduce(
      (sum, t) => sum + (t.replies || 0),
      0
    );
    
    Logger.info(`Engagement metrics - likes: ${totalLikes}, retweets: ${totalRetweets}, replies: ${totalReplies}`);

    // Sort and select top tweets
    const sortedTweets = [...tweetsForEngagement].sort((a, b) => (b.likes || 0) - (a.likes || 0));
    const topTweets = sortedTweets.slice(0, 5).map((t) => ({
      id: t.id,
      text: t.text && t.text.slice(0, 100),
      likes: t.likes,
      retweetCount: t.retweetCount,
      url: t.permanentUrl,
    }));
    
    Logger.info(`Top tweets selected: ${topTweets.length}`);
    if (topTweets.length > 0) {
      Logger.info(`Top tweet example: ${JSON.stringify(topTweets[0])}`);
    }

    // Continue with the existing analytics return...
    return {
      totalTweets: tweets.length,
      directTweets: directTweets.length,
      replies: replies.length,
      retweets: retweets.length,
      engagement: {
        totalLikes,
        totalRetweetCount: totalRetweets,
        totalReplies,
        averageLikes: (totalLikes / tweetsForEngagement.length).toFixed(2),
        topTweets,
      },
      timeRange: {
        start: this.stats.oldestTweetDate ? format(this.stats.oldestTweetDate, "yyyy-MM-dd") : "N/A",
        end: this.stats.newestTweetDate ? format(this.stats.newestTweetDate, "yyyy-MM-dd") : "N/A",
      },
      contentTypes: {
        withImages: tweets.filter((t) => t.photos?.length > 0).length,
        withVideos: tweets.filter((t) => t.videos?.length > 0).length,
        withLinks: tweets.filter((t) => t.urls?.length > 0).length,
        textOnly: tweets.filter(
          (t) => !t.photos?.length && !t.videos?.length && !t.urls?.length
        ).length,
      },
    };
  }

  async logError(error, context = {}) {
    const errorLog = {
      timestamp: new Date().toISOString(),
      error: {
        message: error.message,
        stack: error.stack,
      },
      context: {
        ...context,
        username: this.username,
        sessionDuration: Date.now() - this.stats.startTime,
        rateLimitHits: this.stats.rateLimitHits,
        fallbackUsed: this.stats.fallbackUsed,
        fallbackCount: this.stats.fallbackCount,
      },
      stats: this.stats,
      config: {
        delays: {
          min: this.config.twitter.minDelayBetweenRequests,
          max: this.config.twitter.maxDelayBetweenRequests,
        },
        retries: this.config.twitter.maxRetries,
        fallback: {
          enabled: this.config.fallback.enabled,
          sessionDuration: this.config.fallback.sessionDuration,
        },
      },
    };

    const errorLogPath = path.join(
      this.dataOrganizer.baseDir,
      "meta",
      "error_log.json"
    );

    try {
      let existingLogs = [];
      try {
        const existing = await fs.readFile(errorLogPath, "utf-8");
        existingLogs = JSON.parse(existing);
      } catch {
        // File doesn't exist yet
      }

      existingLogs.push(errorLog);

      // Keep only recent errors
      if (existingLogs.length > 100) {
        existingLogs = existingLogs.slice(-100);
      }

      await fs.writeFile(errorLogPath, JSON.stringify(existingLogs, null, 2));
    } catch (logError) {
      Logger.error(`Failed to save error log: ${logError.message}`);
    }
  }

  async cleanup() {
    try {
      // Cleanup main scraper
      if (this.scraper) {
        await this.scraper.logout();
        Logger.success("🔒 Logged out of primary system");
      }

      // Cleanup fallback system
      if (this.cluster) {
        await this.cluster.close();
        Logger.success("🔒 Cleaned up fallback system");
      }

      Logger.success("✨ Cleanup complete");
    } catch (error) {
      Logger.warn(`⚠️  Cleanup error: ${error.message}`);
    }
  }
}

export default TwitterPipeline;
