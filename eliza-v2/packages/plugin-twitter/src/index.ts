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
import { actionsTable, agentErrorsTable, db, eq, InferSelectModel } from '@squib/db';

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
      try {
        const existingClient = this.getClient(clientId, runtime.agentId);
        if (existingClient) {
          logger.info(`Twitter client already exists for ${clientId}`);
          return existingClient;
        }
      } catch (err) {
        logger.error('error at line 129', err);
      }

      // Validate state object to ensure it contains proper string values
      if (state && typeof state === 'object') {
        Object.entries(state).forEach(([key, value]) => {
          if (
            value !== undefined &&
            value !== null &&
            typeof value !== 'string' &&
            (key.startsWith('TWITTER_') || key === 'config')
          ) {
            logger.warn(`Converting non-string config value for ${key}: ${typeof value} to string`);
            state[key] = String(value);
          }
        });
      }

      // Create new client instance
      const client = new TwitterClientInstance(runtime, state);

      try {
        // Initialize the client
        await client.client.init();
      } catch (initError) {
        logger.error(`Failed to initialize Twitter client:`, initError);

        // Handle specific initialization errors
        if (initError.message?.includes('string argument')) {
          logger.error(
            `Type error during initialization. Check that all credentials are proper strings.`
          );
        }
        throw initError;
      }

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

      try {
        // Emit standardized WORLD_JOINED event once we have client profile
        await this.emitServerJoinedEvent(runtime, client);
      } catch (eventError) {
        logger.error(`Failed to emit WORLD_JOINED event:`, eventError);
        // Continue despite event emission failure
      }

      logger.info(`Created Twitter client for ${clientId}`);
      return client;
    } catch (error) {
      logger.error(`Failed to create Twitter client for ${clientId}:`, error);

      // Log more detailed information about the error
      if (error instanceof TypeError) {
        logger.error('Type error details:', {
          message: error.message,
          stack: error.stack,
          state: typeof state === 'object' ? Object.keys(state) : typeof state,
        });
      }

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

    // Check for character-level Twitter credentials and ensure all values are strings or undefined
    const twitterConfig: Partial<TwitterConfig> = {
      TWITTER_USERNAME:
        runtime.getSetting('TWITTER_USERNAME') !== null
          ? String(runtime.getSetting('TWITTER_USERNAME') || '')
          : undefined,
      TWITTER_PASSWORD:
        runtime.getSetting('TWITTER_PASSWORD') !== null
          ? String(runtime.getSetting('TWITTER_PASSWORD') || '')
          : undefined,
      TWITTER_EMAIL:
        runtime.getSetting('TWITTER_EMAIL') !== null
          ? String(runtime.getSetting('TWITTER_EMAIL') || '')
          : undefined,
      TWITTER_2FA_SECRET:
        runtime.getSetting('TWITTER_2FA_SECRET') !== null
          ? String(runtime.getSetting('TWITTER_2FA_SECRET') || '')
          : undefined,
    };

    // Filter out undefined values
    const config = Object.fromEntries(
      Object.entries(twitterConfig).filter(([_, v]) => v !== undefined)
    ) as TwitterConfig;

    // Validate credentials before proceeding
    if (config.TWITTER_USERNAME && config.TWITTER_PASSWORD && config.TWITTER_EMAIL) {
      try {
        logger.info('Creating default Twitter client from character settings');

        // Deep clone the config to avoid reference issues
        const safeConfig = JSON.parse(JSON.stringify(config));

        // Additional validation to ensure we're passing proper string values
        Object.entries(safeConfig).forEach(([key, value]) => {
          if (typeof value !== 'string' && value !== undefined) {
            logger.warn(`Non-string value found for ${key}: ${typeof value}`);
            if (value === null) {
              safeConfig[key] = undefined;
            } else {
              safeConfig[key] = String(value);
            }
          }
        });

        await twitterClientManager.createClient(runtime, runtime.agentId, safeConfig);
      } catch (error) {
        logger.error('Failed to create default Twitter client:', error);

        // More detailed error analysis
        if (error instanceof TypeError) {
          logger.error(`Type error in Twitter client: ${error.message}`);

          if (error.message.includes('must be of type string')) {
            logger.error(
              'Database expects string but received another type. Check the config values:'
            );
            logger.error(JSON.stringify(config, null, 2));
          }
        }

        throw error;
      }
    } else {
      logger.warn('Missing Twitter credentials, skipping client creation');
    }

    return twitterClientManager;
  }

  async stop(): Promise<void> {
    await this.stopAllClients();
  }

  async approveAction(action: InferSelectModel<typeof actionsTable>) {
    try {
      logger.info('[APPROVE ACTION] AGENT ID FROM ACTION:', action.agentId);
      for (const [key, client] of this.clients.entries()) {
        logger.info(
          `[APPROVE ACTION] CLIENT ID: ${key}, Action agent id: ${action.agentId}, client agent id: ${client?.client?.runtime?.agentId || 'No runtime id'}`
        );

        if (
          client.post &&
          action.type === 'post' &&
          client.client.runtime.agentId === action.agentId
        ) {
          logger.info(
            `[APPROVE ACTION] Post client found, approving action: ${action.id}, for agent id: ${action.agentId}, client id: ${key}`
          );

          try {
            await client.post.createPost(action.data.postContent);

            await db
              .update(actionsTable)
              .set({
                status: 'approved',
              })
              .where(eq(actionsTable.id, action.id));
            return {
              success: true,
              error: null,
            };
          } catch (error) {
            await db.insert(agentErrorsTable).values({
              agentId: action.agentId,
              severity: 'error',
              data: {
                type: 'post',
                content: action.data.postContent,
                scheduledFor: action.postAt || null,
                canRetry: false,
              },
            });
            logger.error('Error posting tweet', {
              error,
            });
            return {
              success: false,
              error: error.message,
            };
          }
        } else if (
          client.timeline &&
          action.type === 'like' &&
          client.client.runtime.agentId === action.agentId
        ) {
          try {
            const { error } = await client.timeline.likeTweet(action.data.tweet);

            if (error) {
              throw new Error(error);
            }

            await db
              .update(actionsTable)
              .set({
                status: 'approved',
              })
              .where(eq(actionsTable.id, action.id));

            return {
              success: true,
              error: null,
            };
          } catch (error) {
            await db.insert(agentErrorsTable).values({
              agentId: action.agentId,
              severity: 'error',
              data: {
                type: 'like',
                originalContent: action.data.tweet.text!,
                scheduledFor: action.postAt || null,
                canRetry: false,
              },
            });
            logger.error('Error liking tweet', {
              error,
            });
            return {
              success: false,
              error: error.message,
            };
          }
        } else if (
          client.timeline &&
          action.type === 'reply' &&
          client.client.runtime.agentId === action.agentId
        ) {
          try {
            await client.timeline.replyToTweet(action.data.tweet, action.data.replyContent);

            await db
              .update(actionsTable)
              .set({
                status: 'approved',
              })
              .where(eq(actionsTable.id, action.id));

            return {
              success: true,
              error: null,
            };
          } catch (error) {
            await db.insert(agentErrorsTable).values({
              agentId: action.agentId,
              severity: 'error',
              data: {
                type: 'reply',
                replyContent: action.data.replyContent,
                originalContent: action.data.tweet.text!,
                scheduledFor: action.postAt || null,
                canRetry: false,
              },
            });
            logger.error('Error replying to tweet', {
              error,
            });
            return {
              success: false,
              error: error.message,
            };
          }
        } else if (
          client.timeline &&
          action.type === 'quote' &&
          client.client.runtime.agentId === action.agentId
        ) {
          try {
            await client.timeline.quoteTweet(action.data.tweet, action.data.quoteContent);

            await db
              .update(actionsTable)
              .set({
                status: 'approved',
              })
              .where(eq(actionsTable.id, action.id));
            return {
              success: true,
              error: null,
            };
          } catch (error) {
            await db.insert(agentErrorsTable).values({
              agentId: action.agentId,
              severity: 'error',
              data: {
                type: 'quote',
                quoteContent: action.data.quoteContent,
                originalContent: action.data.tweet.text!,
                scheduledFor: action.postAt || null,
                canRetry: false,
              },
            });
            logger.error('Error quoting tweet', {
              error,
            });
            return {
              success: false,
              error: error.message,
            };
          }
        } else if (
          client.timeline &&
          action.type === 'repost' &&
          client.client.runtime.agentId === action.agentId
        ) {
          try {
            const { error } = await client.timeline.repostTweet(action.data.tweet);

            if (error) {
              throw new Error(error);
            }

            await db
              .update(actionsTable)
              .set({
                status: 'approved',
              })
              .where(eq(actionsTable.id, action.id));
            return {
              success: true,
              error: null,
            };
          } catch (error) {
            await db.insert(agentErrorsTable).values({
              agentId: action.agentId,
              severity: 'error',
              data: {
                type: 'repost',
                originalContent: action.data.tweet.text!,
                scheduledFor: action.postAt || null,
                canRetry: false,
              },
            });
            logger.error('Error reposting tweet', {
              error,
            });
            return {
              success: false,
              error: error.message,
            };
          }
        }
      }
      return {
        success: false,
        error: 'No client found',
      };
    } catch (error) {
      logger.error('Error in approveAction:', error);

      // If we encounter a type error related to strings, log detailed information
      if (error instanceof TypeError && error.message.includes('string argument')) {
        logger.error('Type error when saving to database. Action data:', {
          actionId: action.id,
          contentType: typeof action.data.postContent,
        });
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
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
