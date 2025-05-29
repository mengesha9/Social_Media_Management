import {
  ChannelType,
  type Content,
  EventType,
  type HandlerCallback,
  type IAgentRuntime,
  type Memory,
  type UUID,
  createUniqueUuid,
  logger,
} from '@elizaos/core';
import type { ClientBase } from './base';
import type { MediaData } from './types';
import { TwitterEventTypes } from './types';
import { sendTweet } from './utils';
import { db } from '@squib/db';
import { actionsTable } from '@squib/db';
/**
 * Class representing a Twitter post client for generating and posting tweets.
 */
export class TwitterPostClient {
  client: ClientBase;
  runtime: IAgentRuntime;
  twitterUsername: string;
  private state: any;
  private tweetTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private stopProcessingActions = false;
  /**
   * Constructor for initializing a new Twitter client with the provided client, runtime, and state
   * @param {ClientBase} client - The client used for interacting with Twitter API
   * @param {IAgentRuntime} runtime - The runtime environment for the agent
   * @param {any} state - The state object containing configuration settings
   */
  constructor(client: ClientBase, runtime: IAgentRuntime, state: any) {
    this.client = client;
    this.state = state;
    this.runtime = runtime;
    this.tweetTimeoutId = null;
    this.stopProcessingActions = false;
    this.twitterUsername =
      state?.TWITTER_USERNAME || (this.runtime.getSetting('TWITTER_USERNAME') as string);

    // ! access passed in settings from character this.runtime.character.settings

    // Log configuration on initialization
    logger.log('Twitter Client Configuration:');
    logger.log(`- Username: ${this.twitterUsername}`);

    logger.log(
      `- Post Interval: ${this.state?.TWITTER_POST_INTERVAL_MIN || this.runtime.getSetting('TWITTER_POST_INTERVAL_MIN') || 90}-${this.state?.TWITTER_POST_INTERVAL_MAX || this.runtime.getSetting('TWITTER_POST_INTERVAL_MAX') || 180} minutes`
    );
  }

  /**
   * Starts the Twitter post client, setting up a loop to periodically generate new tweets.
   */
  async start() {
    const generateNewTweetLoop = async () => {
      if (this.stopProcessingActions) {
        logger.info('Stopping Twitter post client due to flag...');
        return;
      }

      // easy to control posting, we just use the max and randomly add a few minutes

      // this represents the amount of posts taken that day. We need to
      let thisIterationPostPerDay = this.runtime.getSetting('MAX_POSTS_PER_DAY') || 10;
      if (thisIterationPostPerDay > 10) {
        thisIterationPostPerDay -= Math.floor(Math.random() * (5 - 0 + 1)) + 0;
      }

      const interval = 86400000 / thisIterationPostPerDay;

      await this.generateNewTweet();
      logger.info(`Waiting ${interval / 1000 / 60} minutes before generating next tweet`);
      this.tweetTimeoutId = setTimeout(generateNewTweetLoop, interval);
    };

    // Start the loop after a 60 second delay to allow other services to initialize
    logger.info('Waiting 60 seconds before starting posting loop.');
    this.tweetTimeoutId = setTimeout(generateNewTweetLoop, 60 * 1000);
  }

  /**
   * Handles the creation and posting of a tweet by emitting standardized events.
   * This approach aligns with our platform-independent architecture.
   */
  async generateNewTweet() {
    logger.info('Generating new tweet...');
    try {
      const userId = this.client.profile?.id;
      if (!userId) {
        logger.error('Cannot generate tweet: Twitter profile not available');
        return;
      }

      // Create standardized world and room IDs
      const worldId = createUniqueUuid(this.runtime, userId) as UUID;
      const roomId = createUniqueUuid(this.runtime, `${userId}-home`) as UUID;
      // Create a callback for handling the actual posting
      const callback: HandlerCallback = async (content: Content) => {
        try {
          if (content.text.includes('Error: Missing')) {
            logger.info('Error: Missing some context', content);
            return [];
          }

          // final check before post
          if (this.stopProcessingActions) {
            logger.info('Stopping Twitter post client due to flag right before postToTwitter...');
            return [];
          }

          // Post the tweet

          if (this.runtime.getSetting('POST_BEHAVIOR') === 'approval') {
            logger.info('Saving tweet to db to wait for approval: ', content.text);
            try {
              await db.insert(actionsTable).values({
                agentId: this.runtime.agentId as string,
                type: 'post',
                status: 'pending',
                client: 'twitter',
                data: {
                  postContent: content.text,
                  tweet: {
                    id: '',
                    hashtags: [],
                    mentions: [],
                    photos: [],
                    thread: [],
                    urls: [],
                    videos: [],
                  },
                },
              });
            } catch (error) {
              logger.error('Error saving tweet to db: ', error);
            }
            return [];
          }

          logger.info('Posting tweet directly to twitter: ', content.text);
          const result = await this.postToTwitter(content.text, content.mediaData as MediaData[]);

          // If result is null, it means we detected a duplicate tweet and skipped posting
          if (result === null) {
            logger.info('Skipped posting duplicate tweet');
            return [];
          }

          const tweetId =
            (result as any).rest_id || (result as any).id_str || (result as any).legacy?.id_str;

          if (result) {
            const postedTweetId = createUniqueUuid(this.runtime, tweetId);

            await db.insert(actionsTable).values({
              agentId: this.runtime.agentId as string,
              type: 'post',
              status: 'approved',
              client: 'twitter',
              data: {
                postContent: content.text,
                tweet: {
                  id: tweetId,
                  hashtags: [],
                  mentions: [],
                  photos: [],
                  thread: [],
                  urls: [],
                  videos: [],
                },
              },
            });

            // Create memory for the posted tweet
            const postedMemory: Memory = {
              id: postedTweetId,
              entityId: this.runtime.agentId,
              agentId: this.runtime.agentId,
              roomId,
              content: {
                ...content,
                source: 'twitter',
                channelType: ChannelType.FEED,
                type: 'post',
                metadata: {
                  tweetId,
                  postedAt: Date.now(),
                },
              },
              createdAt: Date.now(),
            };

            await this.runtime.createMemory(postedMemory, 'messages');

            return [postedMemory];
          }

          return [];
        } catch (error) {
          logger.error('Error posting tweet:', error, content);
          return [];
        }
      };

      // idk just putting this here
      if (this.stopProcessingActions) {
        logger.info('Stopping Twitter post client due to flag right before emitEvent...');
        return;
      }

      // Emit event to handle the post generation using standard handlers
      this.runtime.emitEvent([EventType.POST_GENERATED, TwitterEventTypes.POST_GENERATED], {
        runtime: this.runtime,
        callback,
        worldId,
        userId,
        roomId,
        source: 'twitter',
      });
    } catch (error) {
      logger.error('Error generating tweet:', error);
    }
  }

  /**
   * Posts content to Twitter
   * @param {string} text The tweet text to post
   * @param {MediaData[]} mediaData Optional media to attach to the tweet
   * @returns {Promise<any>} The result from the Twitter API
   */
  private async postToTwitter(text: string, mediaData: MediaData[] = []): Promise<any> {
    try {
      // Check if this tweet is a duplicate of the last one
      const lastPost = await this.runtime.getCache<any>(
        `twitter/${this.client.profile?.username}/lastPost`
      );
      if (lastPost) {
        // Fetch the last tweet to compare content
        const lastTweet = await this.client.getTweet(lastPost.id);
        if (lastTweet && lastTweet.text === text) {
          logger.warn('Tweet is a duplicate of the last post. Skipping to avoid duplicate.');
          return null;
        }
      }

      // Handle media uploads if needed
      const mediaIds: string[] = [];

      if (mediaData && mediaData.length > 0) {
        for (const media of mediaData) {
          try {
            // TODO: Media upload will need to be updated to use the new API
            // For now, just log a warning that media upload is not supported
            logger.warn('Media upload not currently supported with the modern Twitter API');
          } catch (error) {
            logger.error('Error uploading media:', error);
          }
        }
      }

      const result = await this.createPost(text, mediaData);

      if (!result) {
        logger.error('Error sending tweet; Bad response:');
        return null;
      }

      return result;
    } catch (error) {
      logger.error('Error posting to Twitter:', error);
      throw error;
    }
  }

  async createPost(text: string, mediaData: MediaData[] = []) {
    return sendTweet(this.client, text, mediaData);
  }

  async stop() {
    // Flag to stop all loops
    this.stopProcessingActions = true;

    // Clear the tweet generation timeout
    if (this.tweetTimeoutId) {
      clearTimeout(this.tweetTimeoutId);
      this.tweetTimeoutId = null;
    }

    logger.info(`Twitter post client for agent ${this.runtime.agentId} successfully stopped`);
    // Implement stop functionality if needed
  }
}
