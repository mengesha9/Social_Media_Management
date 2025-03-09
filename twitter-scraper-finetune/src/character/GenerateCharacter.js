import fs from "fs/promises";
import path from "path";
import readline from "readline";
import { createReadStream } from "fs";
import Together from "together-ai";
import dotenv from "dotenv";
import chalk from "chalk";
import ora from "ora";
import { fileURLToPath } from "url";
import TwitterPipeline from "../twitter/TwitterPipeline.js";
import { CharacterCoordinator } from "../agents/character-coordinator.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Performance tracking utility
class PerformanceTracker {
  constructor() {
    this.startTimes = new Map();
    this.durations = new Map();
  }

  start(label) {
    this.startTimes.set(label, Date.now());
    return label;
  }

  end(label) {
    if (!this.startTimes.has(label)) {
      console.warn(`No start time found for ${label}`);
      return 0;
    }
    const duration = Date.now() - this.startTimes.get(label);
    this.durations.set(label, duration);
    return duration;
  }

  getDuration(label) {
    return this.durations.get(label) || 0;
  }

  logSummary() {
    console.log(chalk.cyan("\n===== Performance Summary ====="));
    const sortedEntries = [...this.durations.entries()].sort(
      (a, b) => b[1] - a[1]
    );

    sortedEntries.forEach(([label, duration]) => {
      const seconds = (duration / 1000).toFixed(2);
      console.log(`${chalk.yellow(label)}: ${chalk.green(seconds + "s")}`);
    });
    console.log(chalk.cyan("==============================\n"));
  }
}

class TweetProcessor {
  constructor(username, date) {
    this.username = username.toLowerCase();
    this.originalUsername = username;
    this.date = date || new Date().toISOString().split("T")[0];
    this.characterFile = path.join("characters", `${this.username}.json`);
    this.performanceTracker = new PerformanceTracker();
  }

  async ensureDirectoryExists(dirPath) {
    try {
      await fs.mkdir(dirPath, { recursive: true });
    } catch (error) {
      console.error(`Error creating directory ${dirPath}: ${error.message}`);
    }
  }

  async generateVirtualsCharacter() {
    const totalTimer = this.performanceTracker.start(
      "Total Character Generation"
    );
    try {
      const statsPath = path.join(this.baseDir, "analytics", "stats.json");
      const tweetsPath = path.join(this.baseDir, "raw", "tweets.json");

      const dataLoadTimer = this.performanceTracker.start("Data Loading");
      const stats = JSON.parse(await fs.readFile(statsPath, "utf8"));
      const tweets = JSON.parse(await fs.readFile(tweetsPath, "utf8"));
      const recentTweets = tweets.slice(0, 20);
      const recentTweetsText = recentTweets
        .map((tweet) => tweet.text)
        .join("\n");
      const topTweets = stats.engagement.topTweets
        .map((tweet) => tweet.text)
        .join("\n");
      this.performanceTracker.end(dataLoadTimer);

      // Use the profile data from the pipeline
      if (!this.profile) {
        throw new Error(
          "Profile data not available - pipeline may have been cleaned up"
        );
      }

      const spinner = ora(
        "Generating character using prioritized parallel agents..."
      ).start();

      try {
        const agentTimer = this.performanceTracker.start("Agent Execution");
        // Use the CharacterCoordinator to run all agents in parallel with prioritization
        const coordinator = new CharacterCoordinator();
        const characterData = await coordinator.generateCharacter(
          this.username,
          this.profile,
          topTweets,
          recentTweetsText
        );
        const agentDuration = this.performanceTracker.end(agentTimer);

        spinner.succeed(
          `Character generated successfully in ${(agentDuration / 1000).toFixed(2)}s!`
        );

        const saveTimer = this.performanceTracker.start("File Saving");
        // Save the virtuals character file
        const virtualsDir = path.join(this.baseDir, "character");
        await fs.mkdir(virtualsDir, { recursive: true });
        await fs.writeFile(
          path.join(virtualsDir, "character.json"),
          JSON.stringify(characterData, null, 2)
        );
        this.performanceTracker.end(saveTimer);

        return characterData;
      } catch (error) {
        spinner.fail("Failed to generate character");
        console.error(chalk.red("Error:"), error.message);
        throw error;
      }
    } catch (error) {
      console.error(`Failed to generate virtuals character: ${error.message}`);
      throw error;
    } finally {
      this.performanceTracker.end(totalTimer);
      this.performanceTracker.logSummary();
    }
  }

  async readJsonlFile(filePath) {
    const tweets = [];
    const fileStream = createReadStream(filePath);
    const rl = readline.createInterface({
      input: fileStream,
      crlfDelay: Infinity,
    });

    let lineNumber = 0;
    fileStream.on("error", (error) => {
      console.error(`Error reading file: ${error.message}`);
    });

    for await (const line of rl) {
      lineNumber++;
      if (line.trim()) {
        try {
          tweets.push(JSON.parse(line));
        } catch (error) {
          console.warn(
            `Warning: Could not parse line ${lineNumber}: ${line}. Error: ${error.message}`
          );
        }
      }
    }

    console.log(`Total tweets read: ${tweets.length}`);
    return tweets;
  }

  async processTweets() {
    try {
      console.log(
        `Processing tweets for ${this.originalUsername} from date ${this.date}`
      );

      // Initialize Twitter pipeline and scrape tweets
      console.log("🔍 Scraping tweets...");
      const pipeline = new TwitterPipeline(this.username);
      const analytics = await pipeline.run();

      if (!analytics) {
        throw new Error("Failed to collect tweets");
      }

      // Get and store profile data before cleanup
      this.profile = await pipeline.scraper.getProfile(this.username);

      // Set the baseDir from the pipeline's output directory
      this.baseDir = pipeline.dataOrganizer.baseDir;

      // Generate the virtuals character using the scraped data
      console.log("Generating virtuals character...");
      const virtualsCharacter = await this.generateVirtualsCharacter();
      console.log("✅ Generated virtuals character");

      const tweetsPath = path.join(
        this.baseDir,
        "processed",
        "finetuning.jsonl"
      );
      console.log(`Tweets file path: ${tweetsPath}`);

      try {
        await fs.access(tweetsPath);
      } catch (error) {
        console.log("No processed tweets found, using raw tweets...");
        // If processed tweets don't exist, we'll use the raw tweets
        tweetsPath = path.join(this.baseDir, "raw", "tweets.json");
        try {
          await fs.access(tweetsPath);
        } catch (error) {
          throw new Error(
            `No tweets found for ${this.username} on ${this.date}`
          );
        }
      }

      const tweets = await this.readJsonlFile(tweetsPath);
      console.log(`Read ${tweets.length} tweets from file`);

      // Create character data using virtuals character as base
      const characterData = {
        name: virtualsCharacter.name,
        plugins: [],
        clients: [],
        modelProvider: "anthropic",
        settings: {
          secrets: {},
          voice: {
            model: "en_US-hfc_female-medium",
          },
        },
        system: `Roleplay and generate interesting content on behalf of ${this.username}.`,
        bio: virtualsCharacter.bio,
        lore: virtualsCharacter.lore,
        knowledge: virtualsCharacter.knowledge,
        messageExamples: virtualsCharacter.messageExamples,
        adjectives: virtualsCharacter.adjectives,
        people: virtualsCharacter.people,
        topics: virtualsCharacter.topics,
        style: virtualsCharacter.style,
      };

      const filteredTweets = tweets
        .filter((tweet) => tweet.text)
        .filter((tweet) => !tweet.text.startsWith("RT @"))
        .map((tweet) => ({
          ...tweet,
          text: tweet.text.replace(/@\S+/g, "").trim(),
        }));

      // Add unique tweets as post examples
      const uniqueTweets = Array.from(
        new Set(filteredTweets.map((tweet) => tweet.text))
      );
      characterData.postExamples = uniqueTweets.filter(
        (text) => text.length >= 20 && text.length <= 280
      );

      // Save the character file
      await this.ensureDirectoryExists(path.dirname(this.characterFile));
      await fs.writeFile(
        this.characterFile,
        JSON.stringify(characterData, null, 2),
        "utf-8"
      );

      console.log(`✅ Successfully processed tweets for ${this.username}`);
      console.log(
        `📝 Added ${characterData.postExamples.length} post examples`
      );
      console.log(`📝 Character files saved to:`);
      console.log(`   - ${this.characterFile}`);
      console.log(
        `   - ${path.join(this.baseDir, "character", "character.json")}`
      );
    } catch (error) {
      console.error(`Failed to process tweets: ${error.message}`);
      throw error;
    }
  }
}

// Usage
const run = async () => {
  const args = process.argv.slice(2);
  const username = args[0];
  const date = args[1] || new Date().toISOString().split("T")[0];

  if (!username) {
    console.error("Please provide a username");
    process.exit(1);
  }

  try {
    console.log(`Processing tweets for ${username} from ${date}`);
    const processor = new TweetProcessor(username, date);
    await processor.processTweets();
    // Add explicit process exit on success
    process.exit(0);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
};

run();
