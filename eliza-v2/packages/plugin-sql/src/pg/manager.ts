import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { logger } from '@elizaos/core';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres, { type Sql } from 'postgres';
import type { IDatabaseClientManager } from '../types';

/**
 * Manages connections to a PostgreSQL database using a connection pool.
 * Implements IDatabaseClientManager interface.
 */

export class PostgresConnectionManager implements IDatabaseClientManager<Sql<{}>> {
  private pgClient: Sql<{}>;
  private isShuttingDown = false;
  private readonly connectionTimeout: number = 5000;
  private readonly pgConnectionString: string;

  /**
   * Constructor for creating a connection pool.
   * @param {string} connectionString - The connection string used to connect to the database.
   */
  constructor(connectionString: string) {
    this.pgConnectionString = connectionString;

    this.pgClient = postgres(this.pgConnectionString, {
      max: 20,
      idle_timeout: 30,
      connect_timeout: this.connectionTimeout / 1000,
      onnotice: (msg) => {
        logger.debug('PG onnotice', msg);
      },
    });

    this.setupSignalHandlers();
    logger.info('PostgresConnectionManager initialized successfully with postgres-js');
  }

  /**
   * Asynchronously tests the database connection by executing a query to get the current timestamp.
   *
   * @returns {Promise<boolean>} - A Promise that resolves to true if the database connection test is successful.
   */
  async testConnection(): Promise<boolean> {
    try {
      const result = await this.pgClient`SELECT NOW()`;
      logger.success('Database connection test successful with postgres.js:', result[0]);
      return true;
    } catch (error) {
      logger.error('Database connection test failed:', error);
      throw new Error(`Failed to connect to database: ${(error as Error).message}`);
    }
  }

  /**
   * Sets up event listeners to handle pool cleanup on SIGINT, SIGTERM, and beforeExit events.
   */
  private setupSignalHandlers() {
    process.on('SIGINT', async () => {
      await this.cleanup();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      await this.cleanup();
      process.exit(0);
    });

    process.on('beforeExit', async () => {
      await this.cleanup();
    });
  }

  /**
   * Get the connection pool.
   * @returns {Sql<{}>} The connection pool
   * @throws {Error} If the connection manager is shutting down or an error occurs when trying to get the connection from the pool
   */
  public getConnection(): Sql<{}> {
    if (this.isShuttingDown) {
      throw new Error('Connection manager is shutting down');
    }

    return this.pgClient;
  }

  /**
   * Asynchronously acquires a database client from the connection pool.
   *
   * @returns {Promise<Sql<{}>>} A Promise that resolves with the acquired database client.
   * @throws {Error} If an error occurs while acquiring the database client.
   */
  public async getClient(): Promise<Sql<{}>> {
    if (this.isShuttingDown) {
      throw new Error('Connection manager is shutting down');
    }

    return this.pgClient;
  }

  /**
   * Initializes the PostgreSQL connection manager by testing the connection and logging the result.
   *
   * @returns {Promise<void>} A Promise that resolves once the manager is successfully initialized
   * @throws {Error} If there is an error initializing the connection manager
   */
  public async initialize(): Promise<void> {
    try {
      await this.testConnection();
      logger.debug('PostgreSQL connection manager initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize connection manager:', error);
      throw error;
    }
  }

  /**
   * Asynchronously close the current process by executing a cleanup function.
   * @returns A promise that resolves once the cleanup is complete.
   */
  public async close(): Promise<void> {
    await this.cleanup();
  }

  /**
   * Cleans up and closes the database pool.
   * @returns {Promise<void>} A Promise that resolves when the database pool is closed.
   */
  async cleanup(): Promise<void> {
    try {
      await this.pgClient.end({ timeout: 5 });
      logger.info('Database pool closed');
    } catch (error) {
      logger.error('Error closing database pool:', error);
    }
  }

  /**
   * Asynchronously runs database migrations using the Drizzle library.
   *
   * Drizzle will first check if the migrations are already applied.
   * If there is a diff between database schema and migrations, it will apply the migrations.
   * If they are already applied, it will skip them.
   *
   * @returns {Promise<void>} A Promise that resolves once the migrations are completed successfully.
   */
  async runMigrations(): Promise<void> {
    try {
      const db = drizzle(this.pgClient);

      const packageJsonUrl = await import.meta.resolve('@elizaos/plugin-sql/package.json');
      const packageJsonPath = fileURLToPath(packageJsonUrl);
      const packageRoot = path.dirname(packageJsonPath);
      const migrationsPath = path.resolve(packageRoot, 'drizzle/migrations');
      logger.debug(`Resolved migrations path (pg) using import.meta.resolve: ${migrationsPath}`);

      await migrate(db, {
        migrationsFolder: migrationsPath,
        migrationsSchema: 'public',
      });
    } catch (error) {
      logger.error('Failed to run database migrations (pg):', error);
    }
  }
}
