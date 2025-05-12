import type { Tweet } from "agent-twitter-client";
import {
    composeContext,
    generateText,
    getEmbeddingZeroVector,
    type IAgentRuntime,
    ModelClass,
    stringToUuid,
    type TemplateType,
    type UUID,
    truncateToCompleteSentence,
    parseJSONObjectFromText,
    extractAttributes,
    cleanJsonResponse,
} from "@elizaos/core";
import { elizaLogger } from "@elizaos/core";
import type { ClientBase } from "./base.ts";
import { postActionResponseFooter } from "@elizaos/core";
import { generateTweetActions } from "@elizaos/core";
import { type IImageDescriptionService, ServiceType } from "@elizaos/core";
import { buildConversationThread } from "./utils.ts";
import { twitterMessageHandlerTemplate } from "./interactions.ts";
import { DEFAULT_MAX_TWEET_LENGTH } from "./environment.ts";
import type { State } from "@elizaos/core";
import type { ActionResponse } from "@elizaos/core";

// this.runtime.behaviorSettings.likeFrequency.min
// this.runtime.behaviorSettings.requiresLikeApproval

const MAX_TIMELINES_TO_FETCH = 15;

const twitterPostTemplate = `
# Areas of Expertise
{{knowledge}}

# About {{agentName}} (@{{twitterUserName}}):
{{bio}}
{{lore}}
{{topics}}

{{providers}}

{{characterPostExamples}}

{{postDirections}}

# Task: Generate a post in the voice and style and perspective of {{agentName}} @{{twitterUserName}}.
Write a post that is {{adjective}} about {{topic}} (without mentioning {{topic}} directly), from the perspective of {{agentName}}. Do not add commentary or acknowledge this request, just write the post.
Your response should be 1, 2, or 3 sentences (choose the length at random).
Your response should not contain any questions. Brief, concise statements only. The total character count MUST be less than {{maxTweetLength}}. No emojis. Use \\n\\n (double spaces) between statements if there are multiple statements in your response.`;

export const twitterActionTemplate =
    `
# INSTRUCTIONS: Determine actions for {{agentName}} (@{{twitterUserName}}) based on:
{{bio}}
{{postDirections}}

Guidelines:
- ONLY engage with content that DIRECTLY relates to character's core interests
- Direct mentions are priority IF they are on-topic
- Skip ALL content that is:
  - Off-topic or tangentially related
  - From high-profile accounts unless explicitly relevant
  - Generic/viral content without specific relevance
  - Political/controversial unless central to character
  - Promotional/marketing unless directly relevant

Actions (respond only with tags):
[LIKE] - Perfect topic match AND aligns with character (9.8/10)
[RETWEET] - Exceptional content that embodies character's expertise (9.5/10)
[QUOTE] - Can add substantial domain expertise (9.5/10)
[REPLY] - Can contribute meaningful, expert-level insight (9.5/10)

Tweet:
{{currentTweet}}

# Respond with qualifying action tags only. Default to NO action unless extremely confident of relevance.` +
    postActionResponseFooter;

export class TwitterPostClient {
    client: ClientBase;
    runtime: IAgentRuntime;
    twitterUsername: string;
    private isProcessing = false;
    private lastProcessTime = 0;
    private stopProcessingActions = false;
    private isDryRun: boolean;
    private agentApiUrl: string;

    // Store the timeout for the tweet loop
    private tweetTimeoutId: ReturnType<typeof setTimeout> | null = null;

    constructor(client: ClientBase, runtime: IAgentRuntime) {
        this.client = client;
        this.runtime = runtime;
        this.twitterUsername = this.client.twitterConfig.TWITTER_USERNAME;
        this.isDryRun = this.client.twitterConfig.TWITTER_DRY_RUN;
        this.agentApiUrl = "http://manager:8080";

        // Log configuration on initialization
        elizaLogger.log(`Using agent API URL: ${this.agentApiUrl}`);
        elizaLogger.log("Twitter Client Configuration:");
        elizaLogger.log(`- Username: ${this.twitterUsername}`);
        elizaLogger.log(
            `- Dry Run Mode: ${this.isDryRun ? "enabled" : "disabled"}`,
        );
        elizaLogger.log(
            `- Action Processing: ${
                this.client.twitterConfig.ENABLE_ACTION_PROCESSING
                    ? "enabled"
                    : "disabled"
            }`,
        );
        elizaLogger.log(
            `- Action Interval: ${this.client.twitterConfig.ACTION_INTERVAL} minutes`,
        );
        elizaLogger.log(
            `- Post Immediately: ${
                this.client.twitterConfig.POST_IMMEDIATELY
                    ? "enabled"
                    : "disabled"
            }`,
        );
        elizaLogger.log(
            `- Search Enabled: ${
                this.client.twitterConfig.TWITTER_SEARCH_ENABLE
                    ? "enabled"
                    : "disabled"
            }`,
        );

        const targetUsers = this.client.twitterConfig.TWITTER_TARGET_USERS;
        if (targetUsers) {
            elizaLogger.log(`- Target Users: ${targetUsers}`);
        }

        if (this.isDryRun) {
            elizaLogger.log(
                "Twitter client initialized in dry run mode - no actual tweets should be posted",
            );
        }
    }

    async start() {
        if (!this.client.profile) {
            await this.client.init();
        }

        const generateNewTweetLoop = async () => {
            // Check stop flag at the start of the loop
            if (this.stopProcessingActions) {
                elizaLogger.info(
                    "Tweet generation loop stopped due to stopProcessingActions flag",
                );
                return;
            }

            const lastPost = await this.runtime.cacheManager.get<{
                timestamp: number;
            }>("twitter/" + this.twitterUsername + "/lastPost");

            const lastPostTimestamp = lastPost?.timestamp ?? 0;
            const minMinutes = this.client.twitterConfig.POST_INTERVAL_MIN;
            const maxMinutes = this.client.twitterConfig.POST_INTERVAL_MAX;
            const randomX =
                Math.floor(
                    Math.random() *
                        (this.runtime.behaviorSettings.postFrequency.max -
                            this.runtime.behaviorSettings.postFrequency.min +
                            1),
                ) + this.runtime.behaviorSettings.postFrequency.min;

            const slope = -1 * (156 / 11);
            const intercept = 1455;
            const actionInterval = slope * randomX + intercept;
            elizaLogger.log("minMinutes:", minMinutes);
            elizaLogger.log("maxMinutes:", maxMinutes);
            const randomMinutes =
                Math.floor(Math.random() * (maxMinutes - minMinutes + 1)) +
                minMinutes;
            const delay = 2 * 60 * 1000; // 2 minutes, you can adjust if needed
            // const delay = actionInterval * 60 * 1000; // 2 minutes, you can adjust if needed
            if (Date.now() > lastPostTimestamp + delay) {
                elizaLogger.log("Generating new tweet now...");
                await this.generateNewTweet();
            } else {
                elizaLogger.log(
                    "Skipping tweet generation - too soon since last post",
                );
            }

            // Check stop flag before scheduling next iteration
            if (!this.stopProcessingActions) {
                elizaLogger.info("Setting up next check in", delay, "ms");
                // Save the timeout handle
                this.tweetTimeoutId = setTimeout(() => {
                    generateNewTweetLoop(); // Set up next iteration
                }, delay);

                elizaLogger.log(
                    `Next tweet check scheduled in ${randomMinutes} minutes`,
                );
            } else {
                elizaLogger.info(
                    "Tweet generation loop stopped, not scheduling next iteration",
                );
            }
        };

        const processActionsLoop = async () => {
            elizaLogger.info(
                "Starting action processing loop with the following behavior settings:",
            );
            elizaLogger.info(this.runtime.behaviorSettings);

            // randomX is a random point between postFrequency.min and postFrequency.max
            const randomX =
                Math.floor(
                    Math.random() *
                        (this.runtime.behaviorSettings.postFrequency.max -
                            this.runtime.behaviorSettings.postFrequency.min +
                            1),
                ) + this.runtime.behaviorSettings.postFrequency.min;

            const slope = -1 * (156 / 11);
            const intercept = 1455;
            // const actionInterval = slope * randomX + intercept;
            const actionInterval = 2;

            while (!this.stopProcessingActions) {
                elizaLogger.info("Processing actions...");

                try {
                    if (this.isProcessing) {
                        elizaLogger.info(
                            "Already processing actions, waiting for next interval",
                        );
                        await new Promise((resolve) =>
                            // for testing, we are doing 5 minutes
                            // setTimeout(resolve, 5 * 60 * 1000),
                            setTimeout(resolve, actionInterval * 60 * 1000),
                        );
                        continue;
                    }

                    const results = await this.processTweetActions();
                    if (results) {
                        elizaLogger.info(
                            `Processed ${results.length} tweets successfully`,
                        );
                        elizaLogger.info(
                            `Next action processing scheduled in ${actionInterval} minutes`,
                        );
                        // Check stop flag before waiting for next interval
                        if (!this.stopProcessingActions) {
                            await new Promise((resolve) =>
                                // for testing, we are doing 5 minutes
                                // setTimeout(resolve, 5 * 60 * 1000),
                                setTimeout(resolve, actionInterval * 60 * 1000),
                            );
                        }
                    } else {
                        elizaLogger.info(
                            "No tweets to process, waiting for next interval",
                        );
                        // Check stop flag before waiting
                        if (!this.stopProcessingActions) {
                            await new Promise((resolve) =>
                                // for testing, we are doing 5 minutes
                                // setTimeout(resolve, 5 * 60 * 1000),
                                setTimeout(resolve, actionInterval * 60 * 1000),
                            );
                        }
                    }
                } catch (error) {
                    elizaLogger.error(
                        "Error in action processing loop:",
                        error,
                    );
                    // Add exponential backoff on error, but check stop flag first
                    if (!this.stopProcessingActions) {
                        await new Promise((resolve) =>
                            setTimeout(resolve, 30000),
                        ); // Wait 30s on error
                    }
                }
            }
            elizaLogger.info(
                "Action processing loop stopped due to stopProcessingActions flag",
            );
        };

        if (this.client.twitterConfig.POST_IMMEDIATELY) {
            await this.generateNewTweet();
        }

        elizaLogger.info("Starting tweet generation loop");
        generateNewTweetLoop();
        elizaLogger.log("Tweet generation loop started");

        if (this.client.twitterConfig.ENABLE_ACTION_PROCESSING) {
            processActionsLoop().catch((error) => {
                elizaLogger.error(
                    "Fatal error in process actions loop:",
                    error,
                );
            });
        }
    }

    createTweetObject(
        tweetResult: any,
        client: any,
        twitterUsername: string,
    ): Tweet {
        return {
            id: tweetResult.rest_id,
            name: client.profile.screenName,
            username: client.profile.username,
            text: tweetResult.legacy.full_text,
            conversationId: tweetResult.legacy.conversation_id_str,
            createdAt: tweetResult.legacy.created_at,
            timestamp: new Date(tweetResult.legacy.created_at).getTime(),
            userId: client.profile.id,
            inReplyToStatusId: tweetResult.legacy.in_reply_to_status_id_str,
            permanentUrl: `https://twitter.com/${twitterUsername}/status/${tweetResult.rest_id}`,
            hashtags: [],
            mentions: [],
            photos: [],
            thread: [],
            urls: [],
            videos: [],
        } as Tweet;
    }

    async processAndCacheTweet(
        runtime: IAgentRuntime,
        client: ClientBase,
        tweet: Tweet,
        roomId: UUID,
        newTweetContent: string,
    ) {
        // Cache the last post details
        await runtime.cacheManager.set(
            `twitter/${client.profile.username}/lastPost`,
            {
                id: tweet.id,
                timestamp: Date.now(),
            },
        );

        // Cache the tweet
        await client.cacheTweet(tweet);

        // Log the posted tweet
        elizaLogger.log(`Tweet posted:\n ${tweet.permanentUrl}`);

        // Ensure the room and participant exist
        await runtime.ensureRoomExists(roomId);
        await runtime.ensureParticipantInRoom(runtime.agentId, roomId);

        // Create a memory for the tweet
        await runtime.messageManager.createMemory({
            id: stringToUuid(tweet.id + "-" + runtime.agentId),
            userId: runtime.agentId,
            agentId: runtime.agentId,
            content: {
                text: newTweetContent.trim(),
                url: tweet.permanentUrl,
                source: "twitter",
            },
            roomId,
            embedding: getEmbeddingZeroVector(),
            createdAt: tweet.timestamp,
        });
    }

    async handleNoteTweet(
        client: ClientBase,
        content: string,
        tweetId?: string,
    ) {
        try {
            const noteTweetResult = await client.requestQueue.add(
                async () =>
                    await client.twitterClient.sendNoteTweet(content, tweetId),
            );

            if (noteTweetResult.errors && noteTweetResult.errors.length > 0) {
                // Note Tweet failed due to authorization. Falling back to standard Tweet.
                const truncateContent = truncateToCompleteSentence(
                    content,
                    this.client.twitterConfig.MAX_TWEET_LENGTH,
                );
                return await this.sendStandardTweet(
                    client,
                    truncateContent,
                    tweetId,
                );
            } else {
                return noteTweetResult.data.notetweet_create.tweet_results
                    .result;
            }
        } catch (error) {
            throw new Error(`Note Tweet failed: ${error}`);
        }
    }

    async sendTweetFromApi(content: string, tweetId?: string) {
        try {
            const posted = await this.sendStandardTweet(
                this.client,
                content,
                tweetId,
            );
            return {
                ...posted,
                success: true,
            };
        } catch (error) {
            elizaLogger.error("Error sending tweet:", error);
            return {
                success: false,
            };
        }
    }

    async sendRepostFromApi(tweetId: string) {
        try {
            await this.client.twitterClient.retweet(tweetId);
            return {
                success: true,
            };
        } catch (error) {
            elizaLogger.error("Error sending repost:", error);
            return {
                success: false,
            };
        }
    }

    async sendLikeFromApi(tweetId: string) {
        try {
            await this.client.twitterClient.likeTweet(tweetId);
            return {
                success: true,
            };
        } catch (error) {
            elizaLogger.error("Error sending like:", error);
            return {
                success: false,
            };
        }
    }

    async sendStandardTweet(
        client: ClientBase,
        content: string,
        tweetId?: string,
    ) {
        try {
            const standardTweetResult = await client.requestQueue.add(
                async () =>
                    await client.twitterClient.sendTweet(content, tweetId),
            );
            const body = await standardTweetResult.json();
            if (!body?.data?.create_tweet?.tweet_results?.result) {
                elizaLogger.error("Error sending tweet; Bad response:", body);
                return;
            }
            return body.data.create_tweet.tweet_results.result;
        } catch (error) {
            elizaLogger.error("Error sending standard Tweet:", error);
            throw error;
        }
    }

    async postTweet(
        runtime: IAgentRuntime,
        client: ClientBase,
        cleanedContent: string,
        roomId: UUID,
        newTweetContent: string,
        twitterUsername: string,
    ) {
        try {
            elizaLogger.log(`Posting new tweet:\n`);

            let result;

            if (cleanedContent.length > DEFAULT_MAX_TWEET_LENGTH) {
                result = await this.handleNoteTweet(client, cleanedContent);
            } else {
                result = await this.sendStandardTweet(client, cleanedContent);
            }

            const tweet = this.createTweetObject(
                result,
                client,
                twitterUsername,
            );

            await this.processAndCacheTweet(
                runtime,
                client,
                tweet,
                roomId,
                newTweetContent,
            );
        } catch (error) {
            elizaLogger.error("Error sending tweet:", error);
        }
    }

    /**
     * Generates and posts a new tweet. If isDryRun is true, only logs what would have been posted.
     */
    async generateNewTweet() {
        elizaLogger.log("Generating new tweet");

        try {
            const roomId = stringToUuid(
                "twitter_generate_room-" + this.client.profile.username,
            );
            await this.runtime.ensureUserExists(
                this.runtime.agentId,
                this.client.profile.username,
                this.runtime.character.name,
                "twitter",
            );

            const topics = this.runtime.character.topics.join(", ");

            const state = await this.runtime.composeState(
                {
                    userId: this.runtime.agentId,
                    roomId: roomId,
                    agentId: this.runtime.agentId,
                    content: {
                        text: topics || "",
                        action: "TWEET",
                    },
                },
                {
                    twitterUserName: this.client.profile.username,
                },
            );

            const context = composeContext({
                state,
                template:
                    this.runtime.character.templates?.twitterPostTemplate ||
                    twitterPostTemplate,
            });

            elizaLogger.debug("generate post prompt:\n" + context);

            const response = await generateText({
                runtime: this.runtime,
                context,
                modelClass: ModelClass.SMALL,
            });

            const newTweetContent = cleanJsonResponse(response);

            // Clean and prepare the content
            let cleanedContent = "";
            try {
                const parsedResponse = parseJSONObjectFromText(newTweetContent);
                if (parsedResponse.text) {
                    cleanedContent = parsedResponse.text;
                } else if (typeof parsedResponse === "string") {
                    cleanedContent = parsedResponse;
                }
            } catch (error) {
                elizaLogger.debug("Handling response as plain text");
                cleanedContent = newTweetContent
                    .replace(/^\s*{?\s*"text":\s*"|"\s*}?\s*$/g, "")
                    .replace(/^['"](.*)['"]$/g, "$1")
                    .replace(/\\"/g, '"')
                    .replace(/\\n/g, "\n\n")
                    .trim();
            }

            if (!cleanedContent) {
                cleanedContent = truncateToCompleteSentence(
                    extractAttributes(newTweetContent, ["text"]).text,
                    this.client.twitterConfig.MAX_TWEET_LENGTH,
                );
            }

            if (!cleanedContent) {
                elizaLogger.error(
                    "Failed to extract valid content from response:",
                    {
                        rawResponse: newTweetContent,
                        attempted: "JSON parsing",
                    },
                );
                return;
            }

            const maxTweetLength = this.client.twitterConfig.MAX_TWEET_LENGTH;
            if (maxTweetLength) {
                cleanedContent = truncateToCompleteSentence(
                    cleanedContent,
                    maxTweetLength,
                );
            }

            cleanedContent = cleanedContent
                .replace(/^['"](.*)['"]$/, "$1")
                .replaceAll(/\\n/g, "\n\n");

            if (this.isDryRun) {
                elizaLogger.info(
                    `Dry run: would have posted tweet: ${cleanedContent}`,
                );
                return;
            }

            try {
                if (this.runtime.behaviorSettings.requiresPostApproval) {
                    const pendingTweetResponse = await fetch(
                        `${this.agentApiUrl}/actions/register`,
                        {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                Authorization:
                                    "Bearer " + process.env.ELIZA_SECRET,
                            },
                            body: JSON.stringify({
                                agentId: this.runtime.agentId,
                                type: "post",
                                status: "pending",
                                client: "twitter",
                                data: {
                                    postContent: cleanedContent,
                                },
                            }),
                        },
                    );
                    if (!pendingTweetResponse.ok) {
                        const errorText = await pendingTweetResponse.text();
                        elizaLogger.error(
                            `Failed to create pending tweet: ${pendingTweetResponse.status} ${pendingTweetResponse.statusText}`,
                            { responseBody: errorText },
                        );
                        throw new Error(
                            `Failed to create pending tweet: ${pendingTweetResponse.statusText}`,
                        );
                    }
                    elizaLogger.log(`Created pending tweet: ${cleanedContent}`);
                } else {
                    const postedTweetResponse = await fetch(
                        `${this.agentApiUrl}/actions/register`,
                        {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                Authorization:
                                    "Bearer " + process.env.ELIZA_SECRET,
                            },
                            body: JSON.stringify({
                                agentId: this.runtime.agentId,
                                type: "post",
                                status: "approved",
                                client: "twitter",
                                data: {
                                    postContent: cleanedContent,
                                },
                            }),
                        },
                    );

                    if (postedTweetResponse.status !== 200) {
                        elizaLogger.error(
                            `Error posting tweet: server said ${postedTweetResponse.status}`,
                        );
                        throw new Error(
                            `Error posting tweet: server said ${postedTweetResponse.status}`,
                        );
                    }

                    await this.sendStandardTweet(this.client, cleanedContent);
                    elizaLogger.info("Posted tweet:", cleanedContent);
                }
            } catch (error) {
                elizaLogger.error("Error creating pending tweet:", error);
            }
        } catch (error) {
            elizaLogger.error("Error generating new tweet:", error);
        }
    }

    private async generateTweetContent(
        tweetState: any,
        options?: {
            template?: TemplateType;
            context?: string;
        },
    ): Promise<string> {
        const context = composeContext({
            state: tweetState,
            template:
                options?.template ||
                this.runtime.character.templates?.twitterPostTemplate ||
                twitterPostTemplate,
        });

        const response = await generateText({
            runtime: this.runtime,
            context: options?.context || context,
            modelClass: ModelClass.SMALL,
        });

        elizaLogger.log("generate tweet content response:\n" + response);

        // First clean up any markdown and newlines
        const cleanedResponse = cleanJsonResponse(response);

        // Try to parse as JSON first
        try {
            const jsonResponse = parseJSONObjectFromText(cleanedResponse);
            if (jsonResponse.text) {
                const truncateContent = truncateToCompleteSentence(
                    jsonResponse.text,
                    this.client.twitterConfig.MAX_TWEET_LENGTH,
                );
                return truncateContent;
            }
            if (typeof jsonResponse === "object") {
                const possibleContent =
                    jsonResponse.content ||
                    jsonResponse.message ||
                    jsonResponse.response;
                if (possibleContent) {
                    const truncateContent = truncateToCompleteSentence(
                        possibleContent,
                        this.client.twitterConfig.MAX_TWEET_LENGTH,
                    );
                    return truncateContent;
                }
            }
        } catch (error) {
            // If JSON parsing fails, treat as plain text
            elizaLogger.debug(
                "Handling response as plain text in generateTweetContent",
            );
            // Continue to next step where we'll handle it as plain text
        }

        let truncateContent = truncateToCompleteSentence(
            extractAttributes(cleanedResponse, ["text"]).text,
            this.client.twitterConfig.MAX_TWEET_LENGTH,
        );

        if (!truncateContent) {
            // If not JSON or no valid content found, clean the raw text
            truncateContent = truncateToCompleteSentence(
                cleanedResponse,
                this.client.twitterConfig.MAX_TWEET_LENGTH,
            );
        }

        return truncateContent;
    }

    /**
     * Processes tweet actions (likes, retweets, quotes, replies). If isDryRun is true,
     * only simulates and logs actions without making API calls.
     */
    private async processTweetActions() {
        if (this.isProcessing) {
            elizaLogger.log("Already processing tweet actions, skipping");
            return null;
        }

        try {
            this.isProcessing = true;
            this.lastProcessTime = Date.now();

            elizaLogger.log("Processing tweet actions");

            await this.runtime.ensureUserExists(
                this.runtime.agentId,
                this.twitterUsername,
                this.runtime.character.name,
                "twitter",
            );

            const timelines = await this.client.fetchTimelineForActions(
                MAX_TIMELINES_TO_FETCH,
            );

            if (!timelines || timelines.length === 0) {
                elizaLogger.info("No timelines to process");
                return null;
            }

            const maxActionsProcessing =
                this.client.twitterConfig.MAX_ACTIONS_PROCESSING;
            const processedTimelines = [];

            for (const tweet of timelines) {
                try {
                    if (!tweet || !tweet.id || !tweet.text) {
                        elizaLogger.warn(
                            "Invalid tweet object, skipping",
                            tweet,
                        );
                        continue;
                    }

                    // Skip if we've already processed this tweet
                    const memory =
                        await this.runtime.messageManager.getMemoryById(
                            stringToUuid(tweet.id + "-" + this.runtime.agentId),
                        );
                    if (memory) {
                        elizaLogger.log(
                            `Already processed tweet ID: ${tweet.id}`,
                        );
                        continue;
                    }

                    const roomId = stringToUuid(
                        tweet.conversationId + "-" + this.runtime.agentId,
                    );

                    const tweetState = await this.runtime.composeState(
                        {
                            userId: this.runtime.agentId,
                            roomId,
                            agentId: this.runtime.agentId,
                            content: {
                                text: tweet.text || "",
                                action: "PROCESS_TWEET",
                            },
                        },
                        {
                            twitterUserName: this.twitterUsername,
                            currentTweet: `ID: ${tweet.id}\nFrom: ${tweet.name} (@${tweet.username})\nText: ${tweet.text}`,
                        },
                    );

                    if (!tweetState) {
                        elizaLogger.warn(
                            "Failed to compose tweet state, skipping",
                            tweet,
                        );
                        continue;
                    }

                    const actionContext = composeContext({
                        state: tweetState,
                        template:
                            this.runtime.character.templates
                                ?.twitterActionTemplate ||
                            twitterActionTemplate,
                    });

                    if (!actionContext) {
                        elizaLogger.warn(
                            "Failed to compose action context, skipping",
                            tweet,
                        );
                        continue;
                    }

                    const actionResponse = await generateTweetActions({
                        runtime: this.runtime,
                        context: actionContext,
                        modelClass: ModelClass.SMALL,
                    });

                    if (!actionResponse) {
                        elizaLogger.log(
                            `No valid actions generated for tweet ${tweet.id}`,
                        );
                        continue;
                    }
                    processedTimelines.push({
                        tweet: tweet,
                        actionResponse: actionResponse,
                        tweetState: tweetState,
                        roomId: roomId,
                    });
                } catch (error) {
                    elizaLogger.error(
                        `Error processing tweet ${tweet.id}:`,
                        error,
                    );
                    continue;
                }
            }

            const sortProcessedTimeline = (arr: typeof processedTimelines) => {
                return arr.sort((a, b) => {
                    // Count the number of true values in the actionResponse object
                    const countTrue = (obj: typeof a.actionResponse) =>
                        Object.values(obj).filter(Boolean).length;

                    const countA = countTrue(a.actionResponse);
                    const countB = countTrue(b.actionResponse);

                    // Primary sort by number of true values
                    if (countA !== countB) {
                        return countB - countA;
                    }

                    // Secondary sort by the "like" property
                    if (a.actionResponse.like !== b.actionResponse.like) {
                        return a.actionResponse.like ? -1 : 1;
                    }

                    // Tertiary sort keeps the remaining objects with equal weight
                    return 0;
                });
            };
            // Sort the timeline based on the action decision score,
            // then slice the results according to the environment variable to limit the number of actions per cycle.
            const sortedTimelines = sortProcessedTimeline(
                processedTimelines,
            ).slice(0, maxActionsProcessing);

            return this.processTimelineActions(sortedTimelines); // Return results array to indicate completion
        } catch (error) {
            elizaLogger.error("Error in processTweetActions:", error);
            throw error;
        } finally {
            this.isProcessing = false;
        }
    }

    /**
     * Processes a list of timelines by executing the corresponding tweet actions.
     * Each timeline includes the tweet, action response, tweet state, and room context.
     * Results are returned for tracking completed actions.
     *
     * @param timelines - Array of objects containing tweet details, action responses, and state information.
     * @returns A promise that resolves to an array of results with details of executed actions.
     */
    private async processTimelineActions(
        timelines: {
            tweet: Tweet;
            actionResponse: ActionResponse;
            tweetState: State;
            roomId: UUID;
        }[],
    ): Promise<
        {
            tweetId: string;
            actionResponse: ActionResponse;
            executedActions: string[];
        }[]
    > {
        const results = [];
        for (const timeline of timelines) {
            const { actionResponse, tweetState, roomId, tweet } = timeline;
            try {
                const executedActions: string[] = [];
                // Execute actions
                if (actionResponse.like) {
                    if (this.isDryRun) {
                        elizaLogger.info(
                            `Dry run: would have liked tweet ${tweet.id}`,
                        );
                        executedActions.push("like (dry run)");
                    } else {
                        try {
                            if (
                                this.runtime.behaviorSettings
                                    .requiresLikeApproval
                            ) {
                                const pendingLikeTweetResponse = await fetch(
                                    `${this.agentApiUrl}/actions/register`,
                                    {
                                        method: "POST",
                                        headers: {
                                            "Content-Type": "application/json",
                                            Authorization:
                                                "Bearer " +
                                                process.env.ELIZA_SECRET,
                                        },
                                        body: JSON.stringify({
                                            type: "like",
                                            status: "pending",
                                            client: "twitter",
                                            agentId: this.runtime.agentId,
                                            data: {
                                                tweet: tweet,
                                            },
                                        }),
                                    },
                                );
                                if (!pendingLikeTweetResponse.ok) {
                                    const errorText =
                                        await pendingLikeTweetResponse.text();
                                    elizaLogger.error(
                                        `Failed to create pending like: ${pendingLikeTweetResponse.status} ${pendingLikeTweetResponse.statusText}`,
                                        { responseBody: errorText },
                                    );
                                    throw new Error(
                                        `Failed to create pending like: ${pendingLikeTweetResponse.statusText}`,
                                    );
                                }
                                elizaLogger.log(
                                    `Created pending like: ${pendingLikeTweetResponse}`,
                                );
                            } else {
                                const likeTweetStorageResponse = await fetch(
                                    `${this.agentApiUrl}/actions/register`,

                                    {
                                        method: "POST",
                                        headers: {
                                            "Content-Type": "application/json",
                                            Authorization:
                                                "Bearer " +
                                                process.env.ELIZA_SECRET,
                                        },
                                        body: JSON.stringify({
                                            agentId: this.runtime.agentId,
                                            type: "like",
                                            client: "twitter",
                                            status: "approved",
                                            data: {
                                                tweet: tweet,
                                            },
                                        }),
                                    },
                                );
                                if (likeTweetStorageResponse.status !== 200) {
                                    elizaLogger.error(
                                        `Error liking tweet ${tweet.id}: server said ${likeTweetStorageResponse.status}`,
                                    );
                                    continue;
                                }

                                await this.client.twitterClient.likeTweet(
                                    tweet.id,
                                );

                                executedActions.push("like");
                                elizaLogger.log(`Liked tweet ${tweet.id}`);
                            }
                        } catch (error) {
                            elizaLogger.error(
                                `Error liking tweet ${tweet.id}:`,
                                error,
                            );
                        }
                    }
                }

                if (actionResponse.retweet) {
                    if (this.isDryRun) {
                        elizaLogger.info(
                            `Dry run: would have retweeted tweet ${tweet.id}`,
                        );
                        executedActions.push("retweet (dry run)");
                    } else {
                        try {
                            if (
                                this.runtime.behaviorSettings
                                    .requiresRepostApproval
                            ) {
                                const pendingRetweetTweetResponse = await fetch(
                                    `${this.agentApiUrl}/actions/register`,
                                    {
                                        method: "POST",
                                        headers: {
                                            "Content-Type": "application/json",
                                            Authorization:
                                                "Bearer " +
                                                process.env.ELIZA_SECRET,
                                        },
                                        body: JSON.stringify({
                                            type: "repost",
                                            status: "pending",
                                            client: "twitter",
                                            agentId: this.runtime.agentId,
                                            data: {
                                                tweet: tweet,
                                            },
                                        }),
                                    },
                                );
                                if (!pendingRetweetTweetResponse.ok) {
                                    const errorText =
                                        await pendingRetweetTweetResponse.text();
                                    elizaLogger.error(
                                        `Failed to create pending retweet: ${pendingRetweetTweetResponse.status} ${pendingRetweetTweetResponse.statusText}`,
                                        { responseBody: errorText },
                                    );
                                    throw new Error(
                                        `Failed to create pending retweet: ${pendingRetweetTweetResponse.statusText}`,
                                    );
                                }
                                elizaLogger.log(
                                    `Created pending retweet: ${pendingRetweetTweetResponse}`,
                                );
                            } else {
                                const retweetTweetStorageResponse = await fetch(
                                    `${this.agentApiUrl}/actions/register`,
                                    {
                                        method: "POST",
                                        headers: {
                                            "Content-Type": "application/json",
                                            Authorization:
                                                "Bearer " +
                                                process.env.ELIZA_SECRET,
                                        },
                                        body: JSON.stringify({
                                            agentId: this.runtime.agentId,
                                            client: "twitter",
                                            type: "repost",
                                            status: "approved",
                                            data: {
                                                tweet: tweet,
                                            },
                                        }),
                                    },
                                );
                                if (
                                    retweetTweetStorageResponse.status !== 200
                                ) {
                                    elizaLogger.error(
                                        `Error retweeting tweet ${tweet.id}:`,
                                        retweetTweetStorageResponse,
                                    );
                                    continue;
                                }

                                await this.client.twitterClient.retweet(
                                    tweet.id,
                                );
                                executedActions.push("retweet");
                                elizaLogger.log(`Retweeted tweet ${tweet.id}`);
                            }
                        } catch (error) {
                            elizaLogger.error(
                                `Error retweeting tweet ${tweet.id}:`,
                                error,
                            );
                        }
                    }
                }

                if (actionResponse.quote) {
                    try {
                        // Build conversation thread for context
                        const thread = await buildConversationThread(
                            tweet,
                            this.client,
                        );
                        const formattedConversation = thread
                            .map(
                                (t) =>
                                    `@${t.username} (${new Date(
                                        t.timestamp * 1000,
                                    ).toLocaleString()}): ${t.text}`,
                            )
                            .join("\n\n");

                        // Generate image descriptions if present
                        const imageDescriptions = [];
                        if (tweet.photos?.length > 0) {
                            elizaLogger.log(
                                "Processing images in tweet for context",
                            );
                            for (const photo of tweet.photos) {
                                const description = await this.runtime
                                    .getService<IImageDescriptionService>(
                                        ServiceType.IMAGE_DESCRIPTION,
                                    )
                                    .describeImage(photo.url);
                                imageDescriptions.push(description);
                            }
                        }

                        // Handle quoted tweet if present
                        let quotedContent = "";
                        if (tweet.quotedStatusId) {
                            try {
                                const quotedTweet =
                                    await this.client.twitterClient.getTweet(
                                        tweet.quotedStatusId,
                                    );
                                if (quotedTweet) {
                                    quotedContent = `\nQuoted Tweet from @${quotedTweet.username}:\n${quotedTweet.text}`;
                                }
                            } catch (error) {
                                elizaLogger.error(
                                    "Error fetching quoted tweet:",
                                    error,
                                );
                            }
                        }

                        // Compose rich state with all context
                        const enrichedState = await this.runtime.composeState(
                            {
                                userId: this.runtime.agentId,
                                roomId: stringToUuid(
                                    tweet.conversationId +
                                        "-" +
                                        this.runtime.agentId,
                                ),
                                agentId: this.runtime.agentId,
                                content: {
                                    text: tweet.text,
                                    action: "QUOTE",
                                },
                            },
                            {
                                twitterUserName: this.twitterUsername,
                                currentPost: `From @${tweet.username}: ${tweet.text}`,
                                formattedConversation,
                                imageContext:
                                    imageDescriptions.length > 0
                                        ? `\nImages in Tweet:\n${imageDescriptions
                                              .map(
                                                  (desc, i) =>
                                                      `Image ${i + 1}: ${desc}`,
                                              )
                                              .join("\n")}`
                                        : "",
                                quotedContent,
                            },
                        );

                        const quoteContent = await this.generateTweetContent(
                            enrichedState,
                            {
                                template:
                                    this.runtime.character.templates
                                        ?.twitterMessageHandlerTemplate ||
                                    twitterMessageHandlerTemplate,
                            },
                        );

                        if (!quoteContent) {
                            elizaLogger.error(
                                "Failed to generate valid quote tweet content",
                            );
                            return;
                        }

                        elizaLogger.log(
                            "Generated quote tweet content:",
                            quoteContent,
                        );
                        // Check for dry run mode
                        if (this.isDryRun) {
                            elizaLogger.info(
                                `Dry run: A quote tweet for tweet ID ${tweet.id} would have been posted with the following content: "${quoteContent}".`,
                            );
                            executedActions.push("quote (dry run)");
                        } else {
                            // Send the tweet through request queue
                            const result = await this.client.requestQueue.add(
                                async () =>
                                    await this.client.twitterClient.sendQuoteTweet(
                                        quoteContent,
                                        tweet.id,
                                    ),
                            );

                            const body = await result.json();

                            if (
                                body?.data?.create_tweet?.tweet_results?.result
                            ) {
                                elizaLogger.log(
                                    "Successfully posted quote tweet",
                                );
                                executedActions.push("quote");

                                // Cache generation context for debugging
                                await this.runtime.cacheManager.set(
                                    `twitter/quote_generation_${tweet.id}.txt`,
                                    `Context:\n${enrichedState}\n\nGenerated Quote:\n${quoteContent}`,
                                );
                            } else {
                                elizaLogger.error(
                                    "Quote tweet creation failed:",
                                    body,
                                );
                            }
                        }
                    } catch (error) {
                        elizaLogger.error(
                            "Error in quote tweet generation:",
                            error,
                        );
                    }
                }

                if (actionResponse.reply) {
                    try {
                        await this.handleTextOnlyReply(
                            tweet,
                            tweetState,
                            executedActions,
                        );
                    } catch (error) {
                        elizaLogger.error(
                            `Error replying to tweet ${tweet.id}:`,
                            error,
                        );
                    }
                }

                // Add these checks before creating memory
                await this.runtime.ensureRoomExists(roomId);
                await this.runtime.ensureUserExists(
                    stringToUuid(tweet.userId),
                    tweet.username,
                    tweet.name,
                    "twitter",
                );
                await this.runtime.ensureParticipantInRoom(
                    this.runtime.agentId,
                    roomId,
                );

                if (!this.isDryRun) {
                    // Then create the memory
                    await this.runtime.messageManager.createMemory({
                        id: stringToUuid(tweet.id + "-" + this.runtime.agentId),
                        userId: stringToUuid(tweet.userId),
                        content: {
                            text: tweet.text,
                            url: tweet.permanentUrl,
                            source: "twitter",
                            action: executedActions.join(","),
                        },
                        agentId: this.runtime.agentId,
                        roomId,
                        embedding: getEmbeddingZeroVector(),
                        createdAt: tweet.timestamp * 1000,
                    });
                }

                results.push({
                    tweetId: tweet.id,
                    actionResponse: actionResponse,
                    executedActions,
                });
            } catch (error) {
                elizaLogger.error(`Error processing tweet ${tweet.id}:`, error);
                continue;
            }
        }

        return results;
    }

    /**
     * Handles text-only replies to tweets. If isDryRun is true, only logs what would
     * have been replied without making API calls.
     */
    private async handleTextOnlyReply(
        tweet: Tweet,
        tweetState: any,
        executedActions: string[],
    ) {
        try {
            // Build conversation thread for context
            const thread = await buildConversationThread(tweet, this.client);
            const formattedConversation = thread
                .map(
                    (t) =>
                        `@${t.username} (${new Date(
                            t.timestamp * 1000,
                        ).toLocaleString()}): ${t.text}`,
                )
                .join("\n\n");

            // Generate image descriptions if present
            const imageDescriptions = [];
            if (tweet.photos?.length > 0) {
                elizaLogger.log("Processing images in tweet for context");
                for (const photo of tweet.photos) {
                    const description = await this.runtime
                        .getService<IImageDescriptionService>(
                            ServiceType.IMAGE_DESCRIPTION,
                        )
                        .describeImage(photo.url);
                    imageDescriptions.push(description);
                }
            }

            // Handle quoted tweet if present
            let quotedContent = "";
            if (tweet.quotedStatusId) {
                try {
                    const quotedTweet =
                        await this.client.twitterClient.getTweet(
                            tweet.quotedStatusId,
                        );
                    if (quotedTweet) {
                        quotedContent = `\nQuoted Tweet from @${quotedTweet.username}:\n${quotedTweet.text}`;
                    }
                } catch (error) {
                    elizaLogger.error("Error fetching quoted tweet:", error);
                }
            }

            // Compose rich state with all context
            const enrichedState = await this.runtime.composeState(
                {
                    userId: this.runtime.agentId,
                    roomId: stringToUuid(
                        tweet.conversationId + "-" + this.runtime.agentId,
                    ),
                    agentId: this.runtime.agentId,
                    content: { text: tweet.text, action: "" },
                },
                {
                    twitterUserName: this.twitterUsername,
                    currentPost: `From @${tweet.username}: ${tweet.text}`,
                    formattedConversation,
                    imageContext:
                        imageDescriptions.length > 0
                            ? `\nImages in Tweet:\n${imageDescriptions
                                  .map((desc, i) => `Image ${i + 1}: ${desc}`)
                                  .join("\n")}`
                            : "",
                    quotedContent,
                },
            );

            // Generate and clean the reply content
            const replyText = await this.generateTweetContent(enrichedState, {
                template:
                    this.runtime.character.templates
                        ?.twitterMessageHandlerTemplate ||
                    twitterMessageHandlerTemplate,
            });

            if (!replyText) {
                elizaLogger.error("Failed to generate valid reply content");
                return;
            }

            if (this.isDryRun) {
                elizaLogger.info(
                    `Dry run: reply to tweet ${tweet.id} would have been: ${replyText}`,
                );
                executedActions.push("reply (dry run)");
                return;
            }

            elizaLogger.log("Creating pending reply tweet...");
            if (this.runtime.behaviorSettings.requiresReplyApproval) {
                // Create pending tweet for reply
                const pendingReplyResponse = await fetch(
                    `${this.agentApiUrl}/actions/register`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: "Bearer " + process.env.ELIZA_SECRET,
                        },
                        body: JSON.stringify({
                            type: "reply",
                            status: "pending",
                            client: "twitter",
                            agentId: this.runtime.agentId,
                            data: {
                                tweet: tweet,
                                replyContent: replyText,
                            },
                        }),
                    },
                );

                if (!pendingReplyResponse.ok) {
                    const errorText = await pendingReplyResponse.text();
                    elizaLogger.error(
                        `Failed to create pending reply: ${pendingReplyResponse.status} ${pendingReplyResponse.statusText}`,
                        { responseBody: errorText },
                    );
                    throw new Error(
                        `Failed to create pending reply: ${pendingReplyResponse.statusText}`,
                    );
                }

                elizaLogger.log(
                    `Created pending reply: ${pendingReplyResponse}`,
                );
            } else {
                // Create pending tweet for reply
                const postedReplyResponse = await fetch(
                    `${this.agentApiUrl}/actions/register`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: "Bearer " + process.env.ELIZA_SECRET,
                        },
                        body: JSON.stringify({
                            type: "reply",
                            status: "approved",
                            client: "twitter",
                            agentId: this.runtime.agentId,
                            data: {
                                tweet: tweet,
                                replyContent: replyText,
                            },
                        }),
                    },
                );

                if (!postedReplyResponse.ok) {
                    const errorText = await postedReplyResponse.text();
                    elizaLogger.error(
                        `Failed to create posted reply: ${postedReplyResponse.status} ${postedReplyResponse.statusText}`,
                        { responseBody: errorText },
                    );
                    throw new Error(
                        `Failed to create posted reply: ${postedReplyResponse.statusText}`,
                    );
                }

                await this.sendStandardTweet(this.client, replyText, tweet.id);
            }

            // Cache generation context for debugging
            await this.runtime.cacheManager.set(
                `twitter/reply_generation_${tweet.id}.txt`,
                `Context:\n${enrichedState}\n\nGenerated Reply:\n${replyText}`,
            );
        } catch (error) {
            elizaLogger.error("Error in handleTextOnlyReply:", error);
        }
    }
    async stop() {
        elizaLogger.info(
            `Stopping Twitter post client for agent ${this.runtime.agentId}...`,
        );

        // Flag to stop all loops
        this.stopProcessingActions = true;
        elizaLogger.info("Set stopProcessingActions flag to true");

        // Clear the tweet generation timeout
        if (this.tweetTimeoutId) {
            clearTimeout(this.tweetTimeoutId);
            this.tweetTimeoutId = null;
            elizaLogger.info("Cleared tweet generation timeout");
        }

        // Stop any ongoing tweet action processing
        if (this.isProcessing) {
            elizaLogger.info("Waiting for ongoing tweet actions to finish...");
            this.isProcessing = false;
        }

        // Clear any pending tasks in the request queue
        if (this.client?.requestQueue) {
            elizaLogger.info("Clearing request queue...");
            await this.client.requestQueue.clearQueue();
        }

        elizaLogger.info(
            `Twitter post client for agent ${this.runtime.agentId} successfully stopped`,
        );
    }
}
