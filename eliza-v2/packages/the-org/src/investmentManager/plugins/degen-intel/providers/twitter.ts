// todo: replace Client reference with client reference
// Set up cache adapter for loading cookies
// This action should be able to run on a schedule
// store tweets as memories in db, no reason really to get twitter here

import {
  ChannelType,
  type IAgentRuntime,
  type UUID,
  createUniqueUuid,
  logger,
} from '@elizaos/core';
const TWITTER_SERVICE = 'twitter';

export default class Twitter {
  runtime: IAgentRuntime;
  feedRoomId: UUID;

  constructor(runtime: IAgentRuntime) {
    this.runtime = runtime;
    // Create a consistent room ID for the twitter feed
    this.feedRoomId = createUniqueUuid(runtime, 'twitter-feed');
  }

  async syncRawTweets(): Promise<boolean> {
    const username = this.runtime.getSetting('TWITTER_USERNAME');

    // Ensure feed room exists
    await this.runtime.ensureRoomExists({
      id: this.feedRoomId,
      name: 'Twitter Feed',
      source: 'twitter',
      type: ChannelType.FEED,
    });

    // get the twitterClient from runtime
    const twitterClient = this.runtime.getService(TWITTER_SERVICE) as any;
    if (!twitterClient) {
      logger.error('Twitter client not found');
      return false;
    }

    try {
      // Ensure username is a string
      const usernameStr = String(username);
      const list = twitterClient.getTweets(usernameStr, 200);
      let syncCount = 0;

      for await (const item of list) {
        if (item?.text && !item?.isRetweet) {
          // Ensure id is a string
          const itemId = item.id ? String(item.id) : "";
          if (!itemId) {
            logger.warn('Tweet missing id, skipping');
            continue;
          }
          
          const tweetId = createUniqueUuid(this.runtime, itemId);

          // Check if we already have this tweet
          const existingTweet = await this.runtime.getMemoryById(tweetId);
          if (existingTweet) {
            continue;
          }

          // Ensure all metadata values are properly typed
          const timestamp = typeof item.timestamp === 'number' 
            ? item.timestamp 
            : typeof item.timestamp === 'string'
              ? parseInt(item.timestamp, 10)
              : Date.now() / 1000;
          
          // Create memory for the tweet with properly typed values
          await this.runtime.createMemory(
            {
              id: tweetId,
              entityId: this.runtime.agentId,
              agentId: this.runtime.agentId,
              content: {
                text: String(item.text),
                source: 'twitter',
                metadata: {
                  likes: typeof item.likes === 'number' ? item.likes : 0,
                  retweets: typeof item.retweets === 'number' ? item.retweets : 0,
                  username: item.username ? String(item.username) : '',
                  timestamp: new Date(timestamp * 1000).toISOString(),
                },
              },
              roomId: this.feedRoomId,
              createdAt: timestamp * 1000,
            },
            'messages'
          );

          syncCount++;
        }
      }

      logger.info(`Raw tweet sync [username: ${usernameStr}] synced ${syncCount} new tweets`);

      /** Sleep 10 seconds */
      await new Promise((resolve) => setTimeout(resolve, 10_000));

      return true;
    } catch (error) {
      logger.error('Error syncing tweets:', error);
      return false;
    }
  }
}
