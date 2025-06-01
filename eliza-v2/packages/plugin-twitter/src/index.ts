import {
  ChannelType,
  type Entity,
  EventType,
  type IAgentRuntime,
  type Plugin,
  Role,
  type Room,
  Service,
  type UUID,
  type World,
  createUniqueUuid,
  elizaLogger,
  logger,
} from '@elizaos/core';
import spaceJoin from './actions/spaceJoin';
import { ClientBase } from './base';
import { TWITTER_SERVICE_NAME } from './constants';
import type { TwitterConfig } from './environment';
import { TwitterInteractionClient } from './interactions';
import { TwitterPostClient } from './post';
import { TwitterSpaceClient } from './spaces';
import { TwitterTimelineClient } from './timeline';
import { ClientBaseTestSuite } from './tests';
import { type ITwitterClient, TwitterEventTypes } from './types';
import { actionsTable, db, eq, InferSelectModel } from '@squib/db';

/**
 * A manager that orchestrates all specialized Twitter logic:
 * - client: base operations (login, timeline caching, etc.)
 * - post: autonomous posting logic
 * - search: searching tweets / replying logic
 * - interaction: handling mentions, replies
 * - space: launching and managing Twitter Spaces (optional)
 */
/**
 * TwitterClientInstance class that implements ITwitterClient interface.
 *
 * @class
 * @implements {ITwitterClient}
 */

export class TwitterClientInstance implements ITwitterClient {
  client: ClientBase;
  post: TwitterPostClient;
  interaction: TwitterInteractionClient;
  timeline?: TwitterTimelineClient;
  space?: TwitterSpaceClient;
  service: TwitterService;

  constructor(runtime: IAgentRuntime, state: any) {
    // Pass twitterConfig to the base client
    this.client = new ClientBase(runtime, state);

    // if disabled, just dont create the clients, easy

    if (runtime.getSetting('POST_BEHAVIOR') !== 'disabled') {
      logger.info('Creating post client');
      this.post = new TwitterPostClient(this.client, runtime, state);
    }

    // if both of these are disabled, we don't need to create the client
    if (
      runtime.getSetting('LIKE_BEHAVIOR') !== 'disabled' ||
      runtime.getSetting('REPOST_BEHAVIOR') !== 'disabled' ||
      runtime.getSetting('REPLY_BEHAVIOR') !== 'disabled' ||
      runtime.getSetting('QUOTE_BEHAVIOR') !== 'disabled'
    ) {
      logger.info('Creating timeline client');
      this.timeline = new TwitterTimelineClient(this.client, runtime, state);
    } else {
      logger.info('Skipping timeline client creation');
    }

    // Posting logic
    // if (runtime.getSetting('TWITTER_ENABLE_POST_GENERATION') === true) {
    //   this.post = new TwitterPostClient(this.client, runtime, state);
    // }

    // // Mentions and interactions
    // if (runtime.getSetting('TWITTER_INTERACTION_ENABLE') === true) {
    //   this.interaction = new TwitterInteractionClient(this.client, runtime, state);
    // }

    // // handle timeline
    // if (runtime.getSetting('TWITTER_TIMELINE_ENABLE') === true) {
    //   this.timeline = new TwitterTimelineClient(this.client, runtime, state);
    // }

    // // Optional Spaces logic (enabled if TWITTER_SPACES_ENABLE is true)
    // if (runtime.getSetting('TWITTER_SPACES_ENABLE') === true) {
    //   this.space = new TwitterSpaceClient(this.client, runtime);
    // }

    this.service = TwitterService.getInstance();
  }
}

export class TwitterService extends Service {
  static serviceType: string = TWITTER_SERVICE_NAME;
  capabilityDescription = 'The agent is able to send and receive messages on twitter';
  private static instance: TwitterService;
  private clients: Map<string, TwitterClientInstance> = new Map();

  static getInstance(): TwitterService {
    if (!TwitterService.instance) {
      TwitterService.instance = new TwitterService();
    }
    return TwitterService.instance;
  }

  async createClient(
    runtime: IAgentRuntime,
    clientId: string,
    state: any
  ): Promise<TwitterClientInstance> {
    if (runtime.getSetting('TWITTER_2FA_SECRET') === null) {
      runtime.setSetting('TWITTER_2FA_SECRET', undefined, false);
    }
    try {
      // Check if client already exists
      const existingClient = this.getClient(clientId, runtime.agentId);
      if (existingClient) {
        logger.info(`Twitter client already exists for ${clientId}`);
        return existingClient;
      }

      // Create new client instance
      const client = new TwitterClientInstance(runtime, state);

      // Initialize the client
      await client.client.init();

      if (client.space) {
        client.space.startPeriodicSpaceCheck();
      }

      if (client.post) {
        logger.info('Starting post client');
        client.post.start();
      } else {
        logger.info('No post client');
      }

      if (client.interaction) {
        logger.info('Starting interaction client');
        client.interaction.start();
      } else {
        logger.info('No interaction client');
      }

      if (client.timeline) {
        logger.info('Starting timeline client');
        client.timeline.start();
      } else {
        logger.info('No timeline client');
      }

      // Store the client instance
      this.clients.set(this.getClientKey(clientId, runtime.agentId), client);

      // Emit standardized WORLD_JOINED event once we have client profile
      await this.emitServerJoinedEvent(runtime, client);

      logger.info(`Created Twitter client for ${clientId}`);
      return client;
    } catch (error) {
      logger.error(`Failed to create Twitter client for ${clientId}:`, error);
      throw error;
    }
  }

  /**
   * Emits a standardized WORLD_JOINED event for Twitter
   * @param runtime The agent runtime
   * @param client The Twitter client instance
   */
  private async emitServerJoinedEvent(
    runtime: IAgentRuntime,
    client: TwitterClientInstance
  ): Promise<void> {
    try {
      if (!client.client.profile) {
        logger.warn("Twitter profile not available yet, can't emit WORLD_JOINED event");
        return;
      }

      const profile = client.client.profile;
      const twitterId = profile.id;
      const username = profile.username;

      // Create the world ID based on the twitter user ID
      const worldId = createUniqueUuid(runtime, twitterId) as UUID;

      // For Twitter, we create a single world representing the user's Twitter account
      const world: World = {
        id: worldId,
        name: `${username}'s Twitter`,
        agentId: runtime.agentId,
        serverId: twitterId,
        metadata: {
          ownership: { ownerId: twitterId },
          roles: {
            [twitterId]: Role.OWNER,
          },
          twitter: {
            username: username,
            id: twitterId,
          },
        },
      };

      // We'll create a "home timeline" room
      const homeTimelineRoomId = createUniqueUuid(runtime, `${twitterId}-home`) as UUID;
      const homeTimelineRoom: Room = {
        id: homeTimelineRoomId,
        name: `${username}'s Timeline`,
        source: 'twitter',
        type: ChannelType.FEED,
        channelId: `${twitterId}-home`,
        serverId: twitterId,
        worldId: worldId,
      };

      // Create a "mentions" room
      const mentionsRoomId = createUniqueUuid(runtime, `${twitterId}-mentions`) as UUID;
      const mentionsRoom: Room = {
        id: mentionsRoomId,
        name: `${username}'s Mentions`,
        source: 'twitter',
        type: ChannelType.GROUP,
        channelId: `${twitterId}-mentions`,
        serverId: twitterId,
        worldId: worldId,
      };

      // Create an entity for the Twitter user
      const twitterUserId = createUniqueUuid(runtime, twitterId) as UUID;
      const twitterUser: Entity = {
        id: twitterUserId,
        names: [profile.screenName || username],
        agentId: runtime.agentId,
        metadata: {
          twitter: {
            id: twitterId,
            username: username,
            screenName: profile.screenName || username,
            name: profile.screenName || username,
          },
        },
      };

      // Emit the WORLD_JOINED event
      runtime.emitEvent([TwitterEventTypes.WORLD_JOINED, EventType.WORLD_JOINED], {
        runtime: runtime,
        world: world,
        rooms: [homeTimelineRoom, mentionsRoom],
        users: [twitterUser],
        source: 'twitter',
      });

      logger.info(`Emitted WORLD_JOINED event for Twitter account ${username}`);
    } catch (error) {
      logger.error('Failed to emit WORLD_JOINED event for Twitter:', error);
    }
  }

  getClient(clientId: string, agentId: UUID): TwitterClientInstance | undefined {
    return this.clients.get(this.getClientKey(clientId, agentId));
  }

  async stopClient(clientId: string, agentId: UUID): Promise<void> {
    logger.info(`Stopping Twitter client for by stopClient() ${clientId}`);
    const key = this.getClientKey(clientId, agentId);
    const client = this.clients.get(key);
    if (client) {
      try {
        await client.service.stop();
        this.clients.delete(key);
        logger.info(`Stopped Twitter client for ${clientId}`);
      } catch (error) {
        logger.error(`Error stopping Twitter client for ${clientId}:`, error);
      }
    }
  }

  static async start(runtime: IAgentRuntime) {
    const twitterClientManager = TwitterService.getInstance();

    // Check for character-level Twitter credentials
    const twitterConfig: Partial<TwitterConfig> = {
      TWITTER_USERNAME:
        (runtime.getSetting('TWITTER_USERNAME') as string) ||
        runtime.character.settings?.TWITTER_USERNAME ||
        runtime.character.secrets?.TWITTER_USERNAME,
      TWITTER_PASSWORD:
        (runtime.getSetting('TWITTER_PASSWORD') as string) ||
        runtime.character.settings?.TWITTER_PASSWORD ||
        runtime.character.secrets?.TWITTER_PASSWORD,
      TWITTER_EMAIL:
        (runtime.getSetting('TWITTER_EMAIL') as string) ||
        runtime.character.settings?.TWITTER_EMAIL ||
        runtime.character.secrets?.TWITTER_EMAIL,
      TWITTER_2FA_SECRET:
        (runtime.getSetting('TWITTER_2FA_SECRET') as string) ||
        runtime.character.settings?.TWITTER_2FA_SECRET ||
        runtime.character.secrets?.TWITTER_2FA_SECRET,
    };

    // Filter out undefined values
    const config = Object.fromEntries(
      Object.entries(twitterConfig).filter(([_, v]) => v !== undefined)
    ) as TwitterConfig;

    // If we have enough settings to create a client, do so
    try {
      if (
        config.TWITTER_USERNAME &&
        // Basic auth
        config.TWITTER_PASSWORD &&
        config.TWITTER_EMAIL
        // ||
        // // API auth
        // (config.TWITTER_API_KEY && config.TWITTER_API_SECRET &&
        //  config.TWITTER_ACCESS_TOKEN && config.TWITTER_ACCESS_TOKEN_SECRET)
      ) {
        logger.info('Creating default Twitter client from character settings');
        await twitterClientManager.createClient(runtime, runtime.agentId, config);
      }
    } catch (error) {
      logger.error('Failed to create default Twitter client:', error);
      throw error;
    }

    return twitterClientManager;
  }

  async stop(): Promise<void> {
    await this.stopAllClients();
  }

  async approveAction(action: InferSelectModel<typeof actionsTable>) {
    for (const [key, client] of this.clients.entries()) {
      if (client.post) {
        const post = await client.post.createPost(action.data.postContent);
        await db
          .update(actionsTable)
          .set({
            status: 'approved',
            data: {
              tweet: {
                conversationId: post.legacy.conversation_id_str,
                id: post.legacy.id_str,
                hashtags: [],
                mentions: [],
                photos: [],
                thread: [],
                urls: [],
                userId: post.legacy.user_id_str,
                videos: [],
                views: 0,
                sensitiveContent: false,
                poll: null,
              },
            },
          })
          .where(eq(actionsTable.id, action.id));
        return {
          success: true,
          error: null,
        };
      }
    }
    return {
      success: false,
      error: 'No client found',
    };
  }

  async stopAllClients(): Promise<void> {
    for (const [key, client] of this.clients.entries()) {
      try {
        if (client.post) {
          client.post.stop();
        }
        if (client.timeline) {
          client.timeline.stop();
        }
        // if (client.interaction) {
        //   client.interaction.stop();
        // }
        // if (client.space) {
        //   client.space.stop();
        // }
        // await client.service.stop(); // TESTING
        this.clients.delete(key);
      } catch (error) {
        logger.error(`Error stopping Twitter client ${key}:`, error);
      }
    }
  }

  async;

  private getClientKey(clientId: string, agentId: UUID): string {
    return `${clientId}-${agentId}`;
  }
}

const twitterPlugin: Plugin = {
  name: TWITTER_SERVICE_NAME,
  description: 'Twitter client with per-server instance management',
  services: [TwitterService],
  actions: [spaceJoin],
  tests: [new ClientBaseTestSuite()],
};

export default twitterPlugin;
