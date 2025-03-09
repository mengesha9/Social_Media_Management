import { CharacterCoordinator } from "./character-coordinator.js";
import { AgentLogger } from "./utils/logger.js";

export class CharacterGenerator {
  constructor() {
    this.coordinator = new CharacterCoordinator();
    this.logger = new AgentLogger("CharacterGenerator");
  }

  async generateCharacterCard(
    username,
    profile = null,
    topTweets = "",
    recentTweets = "",
    websiteData = null,
    options = {}
  ) {
    this.logger.start(
      `Starting character card generation ${
        username ? `for ${username}` : "for websites"
      }`
    );

    if (!profile && username) {
      profile = { name: username };
    } else if (!profile) {
      profile = { name: "Website User" };
    }

    if (websiteData && websiteData.length > 0) {
      this.logger.info(`Including data from ${websiteData.length} websites`);
      this.logger.info("Website content prepared for analysis");
    }

    if (
      !topTweets &&
      !recentTweets &&
      (!websiteData || websiteData.length === 0)
    ) {
      this.logger.warn("Insufficient data for character generation");
      return {
        name: profile.name,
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
      };
    }

    const virtualsCharacter = await this.coordinator.generateCharacter(
      username || "website_user",
      profile,
      topTweets,
      recentTweets,
      websiteData,
      {
        onAgentComplete: options.onAgentComplete || (() => {}),
      }
    );

    this.logger.success("Character card generation completed");
    return virtualsCharacter;
  }

  processCharacterData(virtualsCharacter, tweets, websiteData = null) {
    this.logger.start("Processing character data and tweets");
    this.logger.info("Filtering and processing tweets");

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

    const result = JSON.parse(JSON.stringify(virtualsCharacter));

    result.bio = Array.isArray(result.bio) ? result.bio : [];
    result.lore = Array.isArray(result.lore) ? result.lore : [];
    result.knowledge = Array.isArray(result.knowledge) ? result.knowledge : [];
    result.adjectives = Array.isArray(result.adjectives)
      ? result.adjectives
      : [];
    result.topics = Array.isArray(result.topics) ? result.topics : [];

    result.postExamples = postExamples;
    result.websites = websiteSummary;

    return result;
  }
}
