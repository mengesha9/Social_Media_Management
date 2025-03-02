import { CharacterCoordinator } from "./character-coordinator.js";
import { AgentLogger } from "./utils/logger.js";

export class CharacterGenerator {
  constructor() {
    this.coordinator = new CharacterCoordinator();
    this.logger = new AgentLogger("CharacterGenerator");
  }

  async generateCharacterCard(
    username,
    profile,
    topTweets,
    recentTweets,
    websiteData = null
  ) {
    this.logger.start(`Starting character card generation for ${username}`);

    if (websiteData) {
      this.logger.info(`Including data from ${websiteData.length} websites`);
      // Combine website content into a single string for analysis
      const websiteContent = websiteData
        .map((site) => `Website: ${site.url}\n${site.content}`)
        .join("\n\n");
      this.logger.info("Website content prepared for analysis");
    }

    const virtualsCharacter = await this.coordinator.generateCharacter(
      username,
      profile,
      topTweets,
      recentTweets,
      websiteData
    );

    this.logger.success("Character card generation completed");
    return virtualsCharacter;
  }

  processCharacterData(virtualsCharacter, tweets, websiteData = null) {
    this.logger.start("Processing character data and tweets");
    this.logger.info("Filtering and processing tweets");

    // Filter tweets for post examples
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
    const postExamples = uniqueTweets.filter(
      (text) => text.length >= 20 && text.length <= 280
    );

    this.logger.info(`Found ${postExamples.length} suitable post examples`);

    // Add website information if available
    let websiteSummary = null;
    if (websiteData && websiteData.length > 0) {
      this.logger.info("Processing website data");
      websiteSummary = websiteData.map((site) => ({
        url: site.url,
        title: site.content.split("\n")[0].replace("Title: ", "").trim(),
        description:
          site.content
            .split("\n")
            .find((line) => line.startsWith("Description:"))
            ?.replace("Description: ", "")
            .trim() || null,
      }));
      this.logger.info(`Processed ${websiteSummary.length} website summaries`);
    }

    this.logger.success("Character data processing completed");

    return {
      ...virtualsCharacter,
      postExamples,
      websites: websiteSummary,
    };
  }
}
