import fs from "fs/promises";
import path from "path";
import readline from "readline";
import { createReadStream } from "fs";
import OpenAI from "openai";
import dotenv from "dotenv";
import chalk from "chalk";
import ora from "ora";
import { fileURLToPath } from "url";
import TwitterPipeline from "../twitter/TwitterPipeline.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class TweetProcessor {
  constructor(username, date) {
    this.username = username.toLowerCase();
    this.originalUsername = username;
    this.date = date || new Date().toISOString().split("T")[0];
    this.characterFile = path.join("characters", `${this.username}.json`);
  }

  async ensureDirectoryExists(dirPath) {
    try {
      await fs.mkdir(dirPath, { recursive: true });
    } catch (error) {
      console.error(`Error creating directory ${dirPath}: ${error.message}`);
    }
  }

  async generateVirtualsCharacter() {
    try {
      const statsPath = path.join(this.baseDir, "analytics", "stats.json");
      const tweetsPath = path.join(this.baseDir, "raw", "tweets.json");

      const stats = JSON.parse(await fs.readFile(statsPath, "utf8"));
      const tweets = JSON.parse(await fs.readFile(tweetsPath, "utf8"));
      const recentTweets = tweets.slice(0, 20);
      const recentTweetsText = recentTweets
        .map((tweet) => tweet.text)
        .join("\n");
      const topTweets = stats.engagement.topTweets
        .map((tweet) => tweet.text)
        .join("\n");

      // Use the profile data from the pipeline
      if (!this.profile) {
        throw new Error(
          "Profile data not available - pipeline may have been cleaned up"
        );
      }

      const prompt = `You are tasked with creating a detailed character card based on a user's Twitter profile and tweets. This character card will be used to generate AI responses that mimic the user's personality and writing style. Your goal is to create a comprehensive and accurate representation of the user as a fictional character.

The output should be a JSON object with the following structure:

{
    "name": string,
    "bio": string[],
    "lore": string[],
    "knowledge": string[],
    "messageExamples": array,
    "adjectives": string[],
    "people": string[],
    "topics": string[],
    "style": {
        "all": string[],
        "chat": string[],
        "post": string[]
    }
}

Here is the user information you'll be working with:

Handler: ${this.username}
Name: ${this.profile.name}

User Profile:
<profile>
${JSON.stringify(this.profile, null, 2)}
</profile>

Top Tweets:
<top_tweets>
${topTweets}
</top_tweets>

Recent Tweets:
<recent_tweets>
${recentTweetsText}
</recent_tweets>

To create the character card, follow these steps and provide EXTENSIVE data for each category:
*Remember to make it personable to the user*

1. Name: Use the user's display name from their profile.

2. Handler: Use the provided username.

3. Bio: Create 4-6 detailed biography sentences that capture the essence of the user's online persona. Each sentence should focus on a different aspect (career, interests, achievements, personality). Return as array.

4. Lore: Create 5-7 rich background story elements or unique experiences that fit the character's persona. Include:
   - Career milestones
   - Personal achievements
   - Interesting anecdotes
   - Memorable interactions
   - Defining moments
   Return as array.

5. Knowledge: List 15-20 specific areas of expertise or topics the user appears knowledgeable about. Include:
   - Technical skills
   - Industry knowledge
   - Personal interests
   - Methodologies
   - Tools and platforms
   Return as array.

6. Message Examples: Create 6-8 detailed example message exchanges that demonstrate the character's typical interactions. Include a mix of:
   - Professional discussions
   - Casual conversations
   - Advice giving
   - Problem-solving
   - Networking
   Each example should be an array with "user" and "content" objects, showing both sides of the conversation.

7. Adjectives: List 15-20 specific adjectives that best describe the character's personality. Include traits related to:
   - Professional demeanor
   - Personal style
   - Communication approach
   - Problem-solving style
   - Social interactions
   Return as array.

8. People: Extract and list any frequently mentioned people or accounts (without @ symbol). Include:
   - Industry peers
   - Collaborators
   - Influencers
   - Friends
   - Companies/brands
   Aim for 20-25 entries. Return as array.

9. Topics: List 20-25 specific topics the user frequently discusses. Include:
   - Professional subjects
   - Industry trends
   - Personal interests
   - Technical topics
   - Current events
   - Methodologies
   - Tools and platforms
   Return as array.

10. Style: Create comprehensive writing style guidelines in three categories:
    all: [10-12 rules] General writing style rules covering tone, vocabulary, structure
    chat: [8-10 rules] Detailed rules for chat/message interactions
    post: [8-10 rules] Specific rules for social media posts

Each style category should include:
- Tone and voice characteristics
- Vocabulary preferences
- Structural patterns
- Common phrases or expressions
- Response patterns
- Interaction styles
- Content preferences
- Format preferences

Pay special attention to:
- Writing style nuances, including specific vocabulary and phrase patterns
- Recurring themes and how they're discussed
- Detailed interaction patterns with different types of users
- Strong opinions and how they're expressed
- Overall personality traits and how they manifest in communication
- Use of humor, emojis, and informal language
- Professional vs casual communication styles
- Response patterns to different types of content

Format your response as a valid JSON object with each field containing appropriate arrays or objects. Make sure each category is thoroughly populated with specific, detailed entries. Do not include any additional commentary outside the JSON structure.`;

      const openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });

      const spinner = ora("Generating character...").start();

      try {
        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
        });

        const responseJson = JSON.parse(response.choices[0].message.content);
        spinner.succeed("Character generated successfully!");

        // Save the virtuals character file
        const virtualsDir = path.join(this.baseDir, "character");
        await fs.mkdir(virtualsDir, { recursive: true });
        await fs.writeFile(
          path.join(virtualsDir, "character.json"),
          JSON.stringify(responseJson, null, 2)
        );

        return responseJson;
      } catch (error) {
        spinner.fail("Failed to generate character");
        console.error(chalk.red("Error:"), error.message);
        throw error;
      }
    } catch (error) {
      console.error(`Failed to generate virtuals character: ${error.message}`);
      throw error;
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
