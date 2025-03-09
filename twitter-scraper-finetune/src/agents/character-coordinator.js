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
    this.maxRetries = 2; // Number of retries for the entire parallel execution

    this.agentPriorities = {
      lore: 10,
      messageExamples: 9,
      style: 8,
      people: 5,
      topics: 4,
      adjectives: 3,
      bio: 2,
      knowledge: 1,
    };
  }

  async generateCharacter(
    username,
    profile,
    topTweets,
    recentTweets,
    websiteData = null
  ) {
    let retryCount = 0;
    let lastError = null;

    while (retryCount <= this.maxRetries) {
      try {
        this.logger.start(
          `Generating character for user: ${username} (Attempt ${retryCount + 1}/${this.maxRetries + 1})`
        );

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

        this.logger.info("Initializing agents with prioritized execution");

        // Create agent execution groups based on priority
        const highPriorityAgents = this.createPriorityGroup(
          username,
          profile,
          topTweets,
          recentTweets,
          websiteContent,
          7,
          10
        );
        const mediumPriorityAgents = this.createPriorityGroup(
          username,
          profile,
          topTweets,
          recentTweets,
          websiteContent,
          4,
          6
        );
        const lowPriorityAgents = this.createPriorityGroup(
          username,
          profile,
          topTweets,
          recentTweets,
          websiteContent,
          1,
          3
        );

        // Start high priority agents immediately
        const highPriorityPromises = highPriorityAgents.map(
          (agent) => agent.promise
        );

        // Start medium priority agents after a short delay
        setTimeout(() => {
          mediumPriorityAgents.forEach((agent) => agent.start());
        }, 500);

        // Start low priority agents after a longer delay
        setTimeout(() => {
          lowPriorityAgents.forEach((agent) => agent.start());
        }, 1000);

        // Combine all promises
        const allAgentPromises = [
          ...highPriorityPromises,
          ...mediumPriorityAgents.map((agent) => agent.promise),
          ...lowPriorityAgents.map((agent) => agent.promise),
        ];

        // Wait for all agents to complete
        const results = await Promise.allSettled(allAgentPromises);

        // Map results back to their original order for processing
        const orderedResults = this.mapResultsToOriginalOrder([
          ...highPriorityAgents,
          ...mediumPriorityAgents,
          ...lowPriorityAgents,
        ]);

        // Check for any failures
        const failedAgents = orderedResults
          .filter((result) => result.status === "rejected")
          .map((result) => result.agentName);

        if (failedAgents.length > 0) {
          this.logger.warn(`Failed agents: ${failedAgents.join(", ")}`);

          // If we've reached max retries, use default values for failed agents
          if (retryCount === this.maxRetries) {
            this.logger.warn("Using default values for failed agents");

            // Process results and provide defaults for failed ones
            const processedResults = await this.processResults(orderedResults);

            // Create the character data with whatever we have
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
              ...processedResults,
            };

            this.logger.success(
              "Character generation completed with some default values"
            );
            return characterData;
          }

          // Otherwise, retry
          retryCount++;
          const delay = Math.pow(2, retryCount) * 1000; // Exponential backoff
          this.logger.warn(`Retrying in ${delay / 1000} seconds...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }

        // All agents succeeded
        const processedResults = await this.processResults(orderedResults);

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
          ...processedResults,
        };

        this.logger.success("Character generation completed");
        return characterData;
      } catch (error) {
        lastError = error;
        this.logger.error("Character generation failed", error);

        if (retryCount === this.maxRetries) {
          throw new Error(
            `Character generation failed after ${this.maxRetries + 1} attempts: ${error.message}`
          );
        }

        retryCount++;
        const delay = Math.pow(2, retryCount) * 1000; // Exponential backoff
        this.logger.warn(`Retrying in ${delay / 1000} seconds...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw (
      lastError || new Error("Character generation failed for unknown reasons")
    );
  }

  // Create a group of agents within a priority range
  createPriorityGroup(
    username,
    profile,
    topTweets,
    recentTweets,
    websiteContent,
    minPriority,
    maxPriority
  ) {
    const agents = [];

    // Helper to add agent if it falls within the priority range
    const addIfInRange = (agent, agentInstance, agentName, priority) => {
      if (priority >= minPriority && priority <= maxPriority) {
        let resolver;
        const promise = new Promise((resolve) => {
          resolver = resolve;
        });

        agents.push({
          name: agentName,
          priority,
          promise,
          start: () => {
            // Execute the agent and resolve the promise with the result
            agentInstance
              .generate(
                username,
                profile,
                topTweets,
                recentTweets + "\n\n" + websiteContent
              )
              .then((result) => {
                resolver({ status: "fulfilled", value: result, agentName });
              })
              .catch((error) => {
                resolver({ status: "rejected", reason: error, agentName });
              });
          },
        });

        // If this is a high priority agent, start it immediately
        if (priority >= 7) {
          agents[agents.length - 1].start();
        }
      }
    };

    // Add agents based on their priority
    addIfInRange("lore", this.loreAgent, "lore", this.agentPriorities.lore);
    addIfInRange("style", this.styleAgent, "style", this.agentPriorities.style);
    addIfInRange(
      "messageExamples",
      this.messageExamplesAgent,
      "messageExamples",
      this.agentPriorities.messageExamples
    );
    addIfInRange(
      "people",
      this.peopleAgent,
      "people",
      this.agentPriorities.people
    );
    addIfInRange(
      "topics",
      this.topicsAgent,
      "topics",
      this.agentPriorities.topics
    );
    addIfInRange(
      "adjectives",
      this.adjectivesAgent,
      "adjectives",
      this.agentPriorities.adjectives
    );
    addIfInRange("bio", this.bioAgent, "bio", this.agentPriorities.bio);
    addIfInRange(
      "knowledge",
      this.knowledgeAgent,
      "knowledge",
      this.agentPriorities.knowledge
    );

    return agents;
  }

  // Map results back to their original order
  mapResultsToOriginalOrder(agentGroups) {
    return agentGroups.map((agent) => agent.promise);
  }

  // Process results and provide defaults for failed ones
  async processResults(results) {
    const processedData = {};

    // Helper function to get default values based on agent name
    const getDefaultValue = (agentName) => {
      switch (agentName) {
        case "bio":
          return { bio: ["A passionate individual with diverse interests."] };
        case "knowledge":
          return { knowledge: ["Social media", "Communication"] };
        case "lore":
          return { lore: ["Has been active on social media for years."] };
        case "messageExamples":
          return { messageExamples: [] };
        case "adjectives":
          return { adjectives: ["thoughtful", "engaged"] };
        case "people":
          return { people: [] };
        case "topics":
          return { topics: ["social media"] };
        case "style":
          return {
            style: {
              all: ["Communicates clearly and directly."],
              chat: ["Responds in a friendly manner."],
              post: ["Keeps posts concise and informative."],
            },
          };
        default:
          return {};
      }
    };

    // Process each result - properly handling promises
    for (const resultPromise of results) {
      try {
        const result = await resultPromise;
        if (result.status === "fulfilled") {
          Object.assign(processedData, result.value);
        } else {
          this.logger.error(
            `${result.agentName} agent failed: ${result.reason}`
          );
          Object.assign(processedData, getDefaultValue(result.agentName));
        }
      } catch (error) {
        this.logger.error(`Error processing result: ${error.message}`);
      }
    }

    return processedData;
  }
}
