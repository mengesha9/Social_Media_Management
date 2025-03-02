import { BioAgent } from "./bio-agent.js";
import { KnowledgeAgent } from "./knowledge-agent.js";
import { LoreAgent } from "./lore-agent.js";
import { MessageExamplesAgent } from "./message-examples-agent.js";
import { AdjectivesAgent } from "./adjectives-agent.js";
import { PeopleAgent } from "./people-agent.js";
import { TopicsAgent } from "./topics-agent.js";
import { StyleAgent } from "./style-agent.js";
import { AgentLogger } from "./utils/logger.js";
// Import other agents as they're created

export class CharacterCoordinator {
  constructor() {
    this.bioAgent = new BioAgent();
    this.knowledgeAgent = new KnowledgeAgent();
    this.loreAgent = new LoreAgent();
    this.messageExamplesAgent = new MessageExamplesAgent();
    this.adjectivesAgent = new AdjectivesAgent();
    this.peopleAgent = new PeopleAgent();
    this.topicsAgent = new TopicsAgent();
    this.styleAgent = new StyleAgent();
    this.logger = new AgentLogger("CharacterCoordinator");
    // Initialize other agents as they're created
  }

  async generateCharacter(
    username,
    profile,
    topTweets,
    recentTweets,
    websiteData = null
  ) {
    try {
      this.logger.start(`Generating character for user: ${username}`);

      // Prepare website content if available
      let websiteContent = "";
      if (websiteData && websiteData.length > 0) {
        this.logger.info(
          `Processing ${websiteData.length} websites for analysis`
        );
        websiteContent = websiteData
          .map((site) => `Website: ${site.url}\n${site.content}`)
          .join("\n\n");
      }

      this.logger.info("Initializing all agents in parallel");

      // Run all agents in parallel for better performance
      const [
        bio,
        knowledge,
        lore,
        messageExamples,
        adjectives,
        people,
        topics,
        style,
      ] = await Promise.all([
        this.bioAgent
          .generate(
            username,
            profile,
            topTweets,
            recentTweets + "\n\n" + websiteContent
          )
          .catch((error) => {
            this.logger.error("Bio generation failed", error);
            throw error;
          }),
        this.knowledgeAgent
          .generate(
            username,
            profile,
            topTweets,
            recentTweets + "\n\n" + websiteContent
          )
          .catch((error) => {
            this.logger.error("Knowledge generation failed", error);
            throw error;
          }),
        this.loreAgent
          .generate(
            username,
            profile,
            topTweets,
            recentTweets + "\n\n" + websiteContent
          )
          .catch((error) => {
            this.logger.error("Lore generation failed", error);
            throw error;
          }),
        this.messageExamplesAgent
          .generate(username, profile, topTweets, recentTweets)
          .catch((error) => {
            this.logger.error("Message examples generation failed", error);
            throw error;
          }),
        this.adjectivesAgent
          .generate(
            username,
            profile,
            topTweets,
            recentTweets + "\n\n" + websiteContent
          )
          .catch((error) => {
            this.logger.error("Adjectives generation failed", error);
            throw error;
          }),
        this.peopleAgent
          .generate(
            username,
            profile,
            topTweets,
            recentTweets + "\n\n" + websiteContent
          )
          .catch((error) => {
            this.logger.error("People generation failed", error);
            throw error;
          }),
        this.topicsAgent
          .generate(
            username,
            profile,
            topTweets,
            recentTweets + "\n\n" + websiteContent
          )
          .catch((error) => {
            this.logger.error("Topics generation failed", error);
            throw error;
          }),
        this.styleAgent
          .generate(username, profile, topTweets, recentTweets)
          .catch((error) => {
            this.logger.error("Style generation failed", error);
            throw error;
          }),
      ]);

      this.logger.info("All agents completed successfully");
      this.logger.info("Building final character data");

      // Create the character data
      const characterData = {
        name: profile?.name || username,
        plugins: [],
        clients: [],
        modelProvider: "anthropic",
        settings: {
          secrets: {},
          voice: {
            model: "en_US-hfc_female-medium",
          },
        },
        system: `Roleplay and generate interesting content on behalf of ${
          profile?.name || username
        }.`,
        bio,
        lore,
        knowledge,
        messageExamples,
        adjectives,
        people,
        topics,
        style,
      };

      this.logger.success("Character generation completed");
      return characterData;
    } catch (error) {
      this.logger.error("Character generation failed", error);
      throw new Error(`Character generation failed: ${error.message}`);
    }
  }
}
