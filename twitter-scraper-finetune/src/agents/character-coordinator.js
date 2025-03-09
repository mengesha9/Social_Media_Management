import { BioAgent } from "./bio-agent.js";
import { KnowledgeAgent } from "./knowledge-agent.js";
import { LoreAgent } from "./lore-agent.js";
import { MessageExamplesAgent } from "./message-examples-agent.js";
import { AdjectivesAgent } from "./adjectives-agent.js";
import { PeopleAgent } from "./people-agent.js";
import { TopicsAgent } from "./topics-agent.js";
import { StyleAgent } from "./style-agent.js";
import { AgentLogger } from "./utils/logger.js";

export class CharacterCoordinator {
  constructor() {
    this.agents = {
      bio: new BioAgent(),
      knowledge: new KnowledgeAgent(),
      lore: new LoreAgent(),
      messageExamples: new MessageExamplesAgent(),
      adjectives: new AdjectivesAgent(),
      people: new PeopleAgent(),
      topics: new TopicsAgent(),
      style: new StyleAgent(),
    };

    this.logger = new AgentLogger("CharacterCoordinator");
    this.maxRetries = 2;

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

    this.progressCallback = () => {};
  }

  async generateCharacter(
    username,
    profile,
    topTweets,
    recentTweets,
    websiteData = null,
    options = {}
  ) {
    let retryCount = 0;
    let lastError = null;

    if (
      options.onAgentComplete &&
      typeof options.onAgentComplete === "function"
    ) {
      this.progressCallback = options.onAgentComplete;
    }

    const hasTwitterData = username && (topTweets || recentTweets);
    const hasWebsiteData = websiteData && websiteData.length > 0;

    while (retryCount <= this.maxRetries) {
      try {
        this.logger.start(
          `Generating character ${
            username ? `for ${username}` : "from websites"
          } (Attempt ${retryCount + 1}/${this.maxRetries + 1})`
        );

        const websiteContent = this.prepareWebsiteContent(websiteData);

        if (!hasTwitterData && !hasWebsiteData) {
          this.logger.warn("Insufficient data for character generation");
          return {
            name: profile?.name || "Unknown",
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

        this.logger.info(
          `Initializing agents with data source(s): ${
            hasTwitterData ? "Twitter" : ""
          }${hasTwitterData && hasWebsiteData ? " + " : ""}${
            hasWebsiteData ? "Websites" : ""
          }`
        );

        if (!hasTwitterData && hasWebsiteData) {
          this.logger.info(
            "Only website data available, adjusting agent priorities"
          );
        }

        const priorityGroups = {
          high: this.createPriorityGroup(
            username,
            profile,
            topTweets,
            recentTweets,
            websiteContent,
            7,
            10
          ),
          medium: this.createPriorityGroup(
            username,
            profile,
            topTweets,
            recentTweets,
            websiteContent,
            4,
            6
          ),
          low: this.createPriorityGroup(
            username,
            profile,
            topTweets,
            recentTweets,
            websiteContent,
            1,
            3
          ),
        };

        const highPriorityPromises = priorityGroups.high.map(
          (agent) => agent.promise
        );

        setTimeout(
          () => priorityGroups.medium.forEach((agent) => agent.start()),
          500
        );
        setTimeout(
          () => priorityGroups.low.forEach((agent) => agent.start()),
          1000
        );

        const allAgentPromises = [
          ...highPriorityPromises,
          ...priorityGroups.medium.map((agent) => agent.promise),
          ...priorityGroups.low.map((agent) => agent.promise),
        ];

        const results = await Promise.allSettled(allAgentPromises);
        const orderedResults = this.mapResultsToOriginalOrder([
          ...priorityGroups.high,
          ...priorityGroups.medium,
          ...priorityGroups.low,
        ]);

        const failedAgents = orderedResults
          .filter((result) => result.status === "rejected")
          .map((result) => result.agentName);

        if (failedAgents.length > 0) {
          this.logger.warn(`Failed agents: ${failedAgents.join(", ")}`);

          if (retryCount === this.maxRetries) {
            const processedResults = await this.processResults(orderedResults);
            return this.buildCharacterData(
              profile,
              username || "website_user",
              processedResults
            );
          }

          retryCount++;
          const delay = Math.pow(2, retryCount) * 1000;
          this.logger.warn(`Retrying in ${delay / 1000} seconds...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }

        const processedResults = await this.processResults(orderedResults);
        this.logProcessedResults(processedResults);
        return this.buildCharacterData(
          profile,
          username || "website_user",
          processedResults
        );
      } catch (error) {
        lastError = error;
        this.logger.error("Error generating character", error);

        if (retryCount === this.maxRetries) {
          this.logger.error(`Failed after ${this.maxRetries} attempts`);
          throw error;
        }

        retryCount++;
        const delay = Math.pow(2, retryCount) * 1000;
        this.logger.warn(`Retrying in ${delay / 1000} seconds...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw (
      lastError ||
      new Error(
        `Failed to generate character after ${this.maxRetries} attempts`
      )
    );
  }

  prepareWebsiteContent(websiteData) {
    if (!websiteData || websiteData.length === 0) return "";

    this.logger.info(`Processing ${websiteData.length} websites for analysis`);
    return websiteData
      .map((site) => `Website: ${site.url}\n${site.content}`)
      .join("\n\n");
  }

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

    Object.entries(this.agentPriorities).forEach(([agentName, priority]) => {
      if (priority >= minPriority && priority <= maxPriority) {
        const agentInstance = this.agents[agentName];

        const agentExecutor = {
          agentName,
          priority,
          instance: agentInstance,
          start: null,
          promise: null,
        };

        agentExecutor.start = () => {
          agentExecutor.promise = agentInstance
            .generate(username, profile, topTweets, recentTweets)
            .catch((error) => {
              this.logger.error(`${agentName} agent failed:`, error);
              throw error;
            });
        };

        if (minPriority >= 7) {
          agentExecutor.start();
        }

        agents.push(agentExecutor);
      }
    });

    return agents;
  }

  mapResultsToOriginalOrder(agentGroups) {
    return agentGroups.map((agent) => ({
      agentName: agent.agentName,
      priority: agent.priority,
      promise: agent.promise,
      status: "pending",
    }));
  }

  async processResults(orderedResults) {
    const processedData = {};

    let completedAgents = 0;
    const totalAgents = orderedResults.length;

    for (const result of orderedResults) {
      try {
        if (result.promise) {
          const data = await result.promise;
          result.status = "fulfilled";

          if (result.agentName === "style") {
            processedData.style = data.style;
          } else {
            processedData[result.agentName] = data[result.agentName];
          }

          completedAgents++;
          this.logger.info(
            `Agent ${result.agentName} completed (${completedAgents}/${totalAgents})`
          );
          this.progressCallback(result.agentName, completedAgents, totalAgents);
        }
      } catch (error) {
        result.status = "rejected";
        this.logger.error(`Error processing ${result.agentName}:`, error);

        completedAgents++;
        this.progressCallback(
          result.agentName,
          completedAgents,
          totalAgents,
          error
        );
      }
    }

    return processedData;
  }

  logProcessedResults(processedResults) {
    this.logger.info("All agents completed successfully");
    this.logger.info(
      `Processed results fields: ${Object.keys(processedResults).join(", ")}`
    );

    const fieldsToLog = ["bio", "lore", "knowledge", "adjectives"];
    fieldsToLog.forEach((field) => {
      if (processedResults[field]) {
        this.logger.info(`${field} items: ${processedResults[field].length}`);
      }
    });

    if (processedResults.style) {
      this.logger.info("Style object found in processed results");
      this.logger.info(
        `Style all: ${processedResults.style.all?.length || 0} items`
      );
      this.logger.info(
        `Style chat: ${processedResults.style.chat?.length || 0} items`
      );
      this.logger.info(
        `Style post: ${processedResults.style.post?.length || 0} items`
      );
    } else {
      this.logger.warn("No style object found in processed results");
    }
  }

  buildCharacterData(profile, username, processedResults) {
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

    const fieldsToRemove = [
      "styleAll",
      "styleChat",
      "stylePost",
      "all",
      "chat",
      "post",
    ];
    fieldsToRemove.forEach((field) => delete characterData[field]);

    Object.keys(characterData).forEach((key) => {
      if (!isNaN(parseInt(key)) && parseInt(key).toString() === key) {
        delete characterData[key];
      }
    });

    this.logger.success("Character generation completed successfully");
    return characterData;
  }
}
