import type { ClientBase } from './base';
import {
  ChannelType,
  composePromptFromState,
  createUniqueUuid,
  ModelType,
  type IAgentRuntime,
  UUID,
  State,
  type ActionResponse,
  Memory,
  parseKeyValueXml,
} from '@elizaos/core';
import type { Client, Tweet } from './client/index';
import { logger } from '@elizaos/core';
import { actionsTable, db } from '@squib/db';

import { twitterActionTemplate, quoteTweetTemplate, replyTweetTemplate } from './templates';
import { sendTweet, parseActionResponseFromText } from './utils';

enum TIMELINE_TYPE {
  ForYou = 'foryou',
  Following = 'following',
}

export class TwitterTimelineClient {
  client: ClientBase;
  twitterClient: Client;
  runtime: IAgentRuntime;
  isDryRun: boolean;
  timelineType: TIMELINE_TYPE;
  private state: any;
  private stopProcessingActions = false;
  private loopTimeoutId: ReturnType<typeof setTimeout> | null = null;

  private canLike: boolean;
  private canRepost: boolean;
  private canQuote: boolean;
  private canReply: boolean;

  private likeTimeout: ReturnType<typeof setTimeout> | null = null;
  private repostTimeout: ReturnType<typeof setTimeout> | null = null;
  private quoteTimeout: ReturnType<typeof setTimeout> | null = null;
  private replyTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor(client: ClientBase, runtime: IAgentRuntime, state: any) {
    this.client = client;
    this.twitterClient = client.twitterClient;
    this.runtime = runtime;
    this.state = state;
    this.stopProcessingActions = false;
    this.loopTimeoutId = null;

    // so, to manage individual limits on how often we can like,repost,etc.
    // we are going to keep booleans that will be checked at interaction time:
    this.canLike = false;
    this.canRepost = false;
    this.canQuote = false;
    this.canReply = false;
    // Now, we are going to manage this with timeouts.
    this.likeTimeout = null;
    this.repostTimeout = null;
    this.quoteTimeout = null;
    this.replyTimeout = null;

    this.timelineType =
      this.state?.TWITTER_TIMELINE_MODE || this.runtime.getSetting('TWITTER_TIMELINE_MODE');
  }

  async start() {
    const handleTwitterTimelineLoop = () => {
      if (this.stopProcessingActions) {
        logger.info(`${this.runtime.agentId} Twitter timeline loop stopped`);
        return;
      }

      const likeTimeout = 86400000 / this.runtime.getSetting('MAX_LIKES_PER_DAY');
      const repostTimeout = 86400000 / this.runtime.getSetting('MAX_REPOSTS_PER_DAY');
      const quoteTimeout = 86400000 / this.runtime.getSetting('MAX_QUOTES_PER_DAY');
      const replyTimeout = 86400000 / (this.runtime.getSetting('MAX_REPLIES_PER_DAY') * 1.2); // slightly boost replies since it doesn't like to do them as much

      // if it has used its like, and there isn't a timeout already set, set one
      if (!this.likeTimeout && !this.canLike) {
        this.likeTimeout = setTimeout(() => {
          logger.info(`${this.runtime.agentId} can now like`);
          this.canLike = true;
          this.likeTimeout = null;
        }, likeTimeout);
      }

      // if it has used its repost, and there isn't a timeout already set, set one
      if (!this.repostTimeout && !this.canRepost) {
        this.repostTimeout = setTimeout(() => {
          logger.info(`${this.runtime.agentId} can now repost`);
          this.canRepost = true;
          this.repostTimeout = null;
        }, repostTimeout);
      }

      // if it has used its quote, and there isn't a timeout already set, set one
      if (!this.quoteTimeout && !this.canQuote) {
        this.quoteTimeout = setTimeout(() => {
          logger.info(`${this.runtime.agentId} can now quote`);
          this.canQuote = true;
          this.quoteTimeout = null;
        }, quoteTimeout);
      }

      // if it has used its reply, and there isn't a timeout already set, set one
      if (!this.replyTimeout && !this.canReply) {
        this.replyTimeout = setTimeout(() => {
          logger.info(`${this.runtime.agentId} can now reply`);
          this.canReply = true;
          this.replyTimeout = null;
        }, replyTimeout);
      }

      // Only process timeline if it can do something.
      if (this.canReply || this.canQuote || this.canRepost || this.canLike) {
        this.handleTimeline();
      } else {
        logger.info(
          `${this.runtime.agentId} No actions can be performed, skipping timeline processing and waiting until next interval`
        );
      }
      const interval = 2 * 60 * 1000;
      this.loopTimeoutId = setTimeout(handleTwitterTimelineLoop, interval);
    };
    handleTwitterTimelineLoop();
  }

  async getTimeline(count: number): Promise<Tweet[]> {
    const twitterUsername = this.client.profile?.username;
    const homeTimeline =
      this.timelineType === TIMELINE_TYPE.Following
        ? await this.twitterClient.fetchFollowingTimeline(count, [])
        : await this.twitterClient.fetchHomeTimeline(count, []);

    return homeTimeline
      .map((tweet) => ({
        id: tweet.rest_id,
        name: tweet.core?.user_results?.result?.legacy?.name,
        username: tweet.core?.user_results?.result?.legacy?.screen_name,
        text: tweet.legacy?.full_text,
        inReplyToStatusId: tweet.legacy?.in_reply_to_status_id_str,
        timestamp: new Date(tweet.legacy?.created_at).getTime() / 1000,
        userId: tweet.legacy?.user_id_str,
        conversationId: tweet.legacy?.conversation_id_str,
        permanentUrl: `https://twitter.com/${tweet.core?.user_results?.result?.legacy?.screen_name}/status/${tweet.rest_id}`,
        hashtags: tweet.legacy?.entities?.hashtags || [],
        mentions: tweet.legacy?.entities?.user_mentions || [],
        photos:
          tweet.legacy?.entities?.media
            ?.filter((media) => media.type === 'photo')
            .map((media) => ({
              id: media.id_str,
              url: media.media_url_https, // Store media_url_https as url
              alt_text: media.alt_text,
            })) || [],
        thread: tweet.thread || [],
        urls: tweet.legacy?.entities?.urls || [],
        videos: tweet.legacy?.entities?.media?.filter((media) => media.type === 'video') || [],
      }))
      .filter((tweet) => tweet.username !== twitterUsername); // do not perform action on self-tweets
  }

  createTweetId(runtime: IAgentRuntime, tweet: Tweet) {
    return createUniqueUuid(runtime, tweet.id);
  }

  formMessage(runtime: IAgentRuntime, tweet: Tweet) {
    return {
      id: this.createTweetId(runtime, tweet),
      agentId: runtime.agentId,
      content: {
        text: tweet.text || '', // Fix: Ensure text is always a string
        url: tweet.permanentUrl,
        imageUrls: tweet.photos?.map((photo) => photo.url) || [],
        inReplyTo: tweet.inReplyToStatusId
          ? createUniqueUuid(runtime, tweet.inReplyToStatusId)
          : undefined,
        source: 'twitter',
        channelType: ChannelType.GROUP,
        tweet,
      },
      entityId: createUniqueUuid(runtime, tweet.userId),
      roomId: createUniqueUuid(runtime, tweet.conversationId),
      createdAt: tweet.timestamp ? tweet.timestamp * 1000 : Date.now(), // Fix: Handle invalid timestamps
    };
  }

  async handleTimeline() {
    if (this.stopProcessingActions) {
      logger.info(`${this.runtime.agentId} Twitter timeline loop stopped`);
      return;
    }

    const tweets = await this.getTimeline(20);
    // const maxActionsPerCycle = 20;

    // adding this everywhere that wont break it if stopped part way through
    if (this.stopProcessingActions) {
      logger.info(`${this.runtime.agentId} Twitter timeline loop stopped`);
      return;
    }

    // temporarily changing this to 5 for testing
    const maxActionsPerCycle = 5;
    const tweetDecisions = [];
    for (const tweet of tweets) {
      try {
        const tweetId = this.createTweetId(this.runtime, tweet);
        // Skip if we've already processed this tweet
        const memory = await this.runtime.getMemoryById(tweetId);
        if (memory) {
          // logger.info(`Already processed tweet ID: ${tweet.id}`);
          continue;
        }

        const roomId = createUniqueUuid(this.runtime, tweet.conversationId);

        const message = this.formMessage(this.runtime, tweet);

        let state = await this.runtime.composeState(message);

        const actionRespondPrompt =
          composePromptFromState({
            state,
            template:
              this.runtime.character.templates?.twitterActionTemplate || twitterActionTemplate,
          }) +
          `
Tweet:
${tweet.text}

# Respond with qualifying action tags only.

Choose any combination of [LIKE], [RETWEET], [QUOTE], and [REPLY] that are appropriate. Each action must be on its own line. Your response must only include the chosen actions.`;

        if (this.stopProcessingActions) {
          logger.info(`${this.runtime.agentId} Twitter timeline loop stopped`);
          return;
        }

        const actionResponse = await this.runtime.useModel(ModelType.TEXT_SMALL, {
          prompt: actionRespondPrompt,
        });

        if (this.stopProcessingActions) {
          logger.info(`${this.runtime.agentId} Twitter timeline loop stopped`);
          return;
        }

        if (!actionResponse) {
          logger.log(`${this.runtime.agentId} No valid actions generated for tweet ${tweet.id}`);
          continue;
        }

        const { actions } = parseActionResponseFromText(actionResponse.trim());

        logger.info(
          `${this.runtime.agentId} Tweet ${tweet.id} actions: Like: ${actions.like}, Repost: ${actions.retweet}, Quote: ${actions.quote}, Reply: ${actions.reply}`
        );

        tweetDecisions.push({
          tweet: tweet,
          actionResponse: actions,
          tweetState: state,
          roomId: roomId,
        });
      } catch (error) {
        logger.error(
          `${this.runtime.agentId} Error processing tweet on line 270: ${tweet.id}:`,
          error
        );
        continue;
      }
    }

    const rankByActionRelevance = (arr) => {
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
    const prioritizedTweets = rankByActionRelevance(tweetDecisions);

    this.processTimelineActions(prioritizedTweets);
  }

  private async processTimelineActions(
    tweetDecisions: {
      tweet: Tweet;
      actionResponse: ActionResponse;
      tweetState: State;
      roomId: UUID;
    }[]
  ): Promise<
    {
      tweetId: string;
      actionResponse: ActionResponse;
      executedActions: string[];
    }[]
  > {
    const results = [];
    for (const decision of tweetDecisions) {
      const { actionResponse, tweetState, roomId, tweet } = decision;
      const entityId = createUniqueUuid(this.runtime, tweet.userId);
      const worldId = createUniqueUuid(this.runtime, tweet.userId);

      await this.ensureTweetWorldContext(tweet, roomId, worldId, entityId);

      try {
        const message = this.formMessage(this.runtime, tweet);

        if (this.stopProcessingActions) {
          logger.info(`${this.runtime.agentId} Twitter timeline loop stopped`);
          return;
        }

        // cant stop it here, embedding and memory already were created
        // Execute actions

        if (
          actionResponse.like &&
          this.canLike &&
          this.runtime.getSetting('LIKE_BEHAVIOR') !== 'disabled'
        ) {
          await Promise.all([
            this.runtime.addEmbeddingToMemory(message),
            this.runtime.createMemory(message, 'messages'),
          ]);

          this.handleLikeAction(tweet);
          logger.debug('Setting canLike to false');
          this.canLike = false;
        }

        if (
          actionResponse.retweet &&
          this.canRepost &&
          this.runtime.getSetting('REPOST_BEHAVIOR') !== 'disabled'
        ) {
          await Promise.all([
            this.runtime.addEmbeddingToMemory(message),
            this.runtime.createMemory(message, 'messages'),
          ]);
          this.handleRetweetAction(tweet);
          logger.debug('Setting canRepost to false');
          this.canRepost = false;
        }

        if (
          actionResponse.quote &&
          this.canQuote &&
          this.runtime.getSetting('QUOTE_BEHAVIOR') !== 'disabled'
        ) {
          await Promise.all([
            this.runtime.addEmbeddingToMemory(message),
            this.runtime.createMemory(message, 'messages'),
          ]);
          this.handleQuoteAction(tweet);
          logger.debug('Setting canQuote to false');
          this.canQuote = false;
        }

        if (
          actionResponse.reply &&
          this.canReply &&
          this.runtime.getSetting('REPLY_BEHAVIOR') !== 'disabled'
        ) {
          await Promise.all([
            this.runtime.addEmbeddingToMemory(message),
            this.runtime.createMemory(message, 'messages'),
          ]);
          this.handleReplyAction(tweet);
          logger.debug('Setting canReply to false');
          this.canReply = false;
        }
      } catch (error) {
        logger.error(
          `${this.runtime.agentId} Error processing on line 399 tweet: ${tweet.id}`,
          error
        );
        continue;
      }
    }

    return results;
  }

  private async ensureTweetWorldContext(tweet: Tweet, roomId: UUID, worldId: UUID, entityId: UUID) {
    await this.runtime.ensureConnection({
      entityId,
      roomId,
      userName: tweet.username,
      name: tweet.name,
      worldName: `${tweet.name}'s Twitter`,
      source: 'twitter',
      type: ChannelType.GROUP,
      channelId: tweet.conversationId,
      serverId: tweet.userId,
      worldId,
      metadata: {
        ownership: { ownerId: tweet.userId },
        twitter: {
          username: tweet.username,
          id: tweet.userId,
          name: tweet.name,
        },
      },
    });
  }

  async handleLikeAction(tweet: Tweet) {
    try {
      logger.info(`${this.runtime.agentId} handleLikeAction for tweet ${tweet.id}`);
      if (this.runtime.getSetting('LIKE_BEHAVIOR') === 'approval') {
        await db.insert(actionsTable).values({
          agentId: this.runtime.agentId as string,
          type: 'like',
          status: 'pending',
          client: 'twitter',
          data: { tweet },
        });
        return;
      } else {
        await this.twitterClient.likeTweet(tweet.id);
        await db.insert(actionsTable).values({
          agentId: this.runtime.agentId as string,
          type: 'like',
          status: 'approved',
          client: 'twitter',
          data: { tweet },
        });
      }
    } catch (error) {
      logger.error(
        `${this.runtime.agentId} Error in handleLikeAction for tweet ${tweet.id}:`,
        error
      );
    }
  }

  async handleRetweetAction(tweet: Tweet) {
    try {
      logger.info(`${this.runtime.agentId} handleRetweetAction for tweet ${tweet.id}`);
      if (this.runtime.getSetting('REPOST_BEHAVIOR') === 'approval') {
        await db.insert(actionsTable).values({
          agentId: this.runtime.agentId as string,
          type: 'repost',
          status: 'pending',
          client: 'twitter',
          data: { tweet },
        });
      } else {
        await this.twitterClient.retweet(tweet.id);
        await db.insert(actionsTable).values({
          agentId: this.runtime.agentId as string,
          type: 'repost',
          status: 'approved',
          client: 'twitter',
          data: { tweet },
        });
      }
    } catch (error) {
      logger.error(
        `${this.runtime.agentId} Error in handleRetweetAction for tweet ${tweet.id}:`,
        error
      );
    }
  }

  async handleQuoteAction(tweet: Tweet) {
    try {
      logger.info(`${this.runtime.agentId} handleQuoteAction for tweet ${tweet.id}`);
      const message = this.formMessage(this.runtime, tweet);

      let state = await this.runtime.composeState(message);

      const quotePrompt =
        composePromptFromState({
          state,
          template: this.runtime.character.templates?.quoteTweetTemplate || quoteTweetTemplate,
        }) +
        `
You are responding to this tweet:
${tweet.text}`;

      const quoteResponse = await this.runtime.useModel(ModelType.TEXT_SMALL, {
        prompt: quotePrompt,
      });

      const responseObject = parseKeyValueXml(quoteResponse);

      if (responseObject.post) {
        if (this.runtime.getSetting('QUOTE_BEHAVIOR') === 'approval') {
          await db.insert(actionsTable).values({
            agentId: this.runtime.agentId as string,
            type: 'quote',
            status: 'pending',
            client: 'twitter',
            data: { quoteContent: responseObject.post, tweet },
          });
          return;
        }
        const result = await this.client.requestQueue.add(
          async () => await this.twitterClient.sendQuoteTweet(responseObject.post, tweet.id)
        );

        const body = await result.json();

        if (body?.data?.create_tweet?.tweet_results?.result) {
          await db.insert(actionsTable).values({
            agentId: this.runtime.agentId as string,
            type: 'quote',
            status: 'approved',
            client: 'twitter',
            data: { quoteContent: responseObject.post, tweet },
          });
        } else {
          logger.error(
            `${this.runtime.agentId} Quote tweet creation failed for ${tweet.id}:`,
            body
          );
        }

        // Create memory for our response
        const responseId = createUniqueUuid(this.runtime, body.rest_id);
        const responseMemory: Memory = {
          id: responseId,
          entityId: this.runtime.agentId,
          agentId: this.runtime.agentId,
          roomId: message.roomId,
          content: {
            text: responseObject.post || '', // Fix: Use post as text content
            source: 'twitter',
            channelType: ChannelType.GROUP,
            inReplyTo: message.id,
          },
          createdAt: Date.now(),
        };

        // Save the response to memory
        await this.runtime.createMemory(responseMemory, 'messages');
      }
    } catch (error) {
      logger.error(
        `${this.runtime.agentId} Error in handleQuoteAction for tweet ${tweet.id}:`,
        error
      );
    }
  }

  async handleReplyAction(tweet: Tweet) {
    try {
      logger.info(`${this.runtime.agentId} handleReplyAction for tweet ${tweet.id}`);
      const message = this.formMessage(this.runtime, tweet);

      let state = await this.runtime.composeState(message);

      const replyPrompt =
        composePromptFromState({
          state,
          template: this.runtime.character.templates?.replyTweetTemplate || replyTweetTemplate,
        }) +
        `
You are responding to this tweet:
${tweet.text}`;

      const replyResponse = await this.runtime.useModel(ModelType.TEXT_SMALL, {
        prompt: replyPrompt,
      });

      const responseObject = parseKeyValueXml(replyResponse);

      if (responseObject.post) {
        if (this.runtime.getSetting('REPLY_BEHAVIOR') === 'approval') {
          await db.insert(actionsTable).values({
            agentId: this.runtime.agentId as string,
            type: 'reply',
            status: 'pending',
            client: 'twitter',
            data: { replyContent: responseObject.post, tweet },
          });
          return;
        }
        const tweetResult = await sendTweet(this.client, responseObject.post, [], tweet.id);

        if (!tweetResult) {
          throw new Error('Failed to get tweet result from response');
        }

        db.insert(actionsTable).values({
          agentId: this.runtime.agentId as string,
          type: 'reply',
          status: 'approved',
          client: 'twitter',
          data: { replyContent: responseObject.post, tweet },
        });

        // Create memory for our response
        const responseId = createUniqueUuid(this.runtime, tweetResult.rest_id);
        const responseMemory: Memory = {
          id: responseId,
          entityId: this.runtime.agentId,
          agentId: this.runtime.agentId,
          roomId: message.roomId,
          content: {
            text: responseObject.post || '', // Fix: Use post as text content
            source: 'twitter',
            channelType: ChannelType.GROUP,
            inReplyTo: message.id,
          },
          createdAt: Date.now(),
        };

        // Save the response to memory
        await this.runtime.createMemory(responseMemory, 'messages');
      }
    } catch (error) {
      logger.error(
        `${this.runtime.agentId} Error in handleReplyAction for tweet ${tweet.id}:`,
        error
      );
    }
  }

  async replyToTweet(tweet: Tweet, replyContent: string) {
    return sendTweet(this.client, replyContent, [], tweet.id);
  }

  async quoteTweet(tweet: Tweet, quoteContent: string) {
    return this.twitterClient.sendQuoteTweet(quoteContent, tweet.id);
  }

  async repostTweet(tweet: Tweet) {
    return this.twitterClient.retweet(tweet.id);
  }

  async likeTweet(tweet: Tweet) {
    return this.twitterClient.likeTweet(tweet.id);
  }

  async stop() {
    // Flag to stop all loops
    this.stopProcessingActions = true;

    // Clear the tweet generation timeout
    if (this.loopTimeoutId) {
      clearTimeout(this.loopTimeoutId);
      this.loopTimeoutId = null;
    }

    logger.info(`${this.runtime.agentId} Twitter timeline client successfully stopped`);
    // Implement stop functionality if needed
  }
}
