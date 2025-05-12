import dotenv from "dotenv";

dotenv.config();

export const config = {
  server: {
    port: process.env.PORT || 3000,
    env: process.env.NODE_ENV || "development",
    baseURL: process.env.BASE_URL || "http://manager:8080",
  },
  redis: {
    host: process.env.REDIS_HOST || "localhost",
    port: parseInt(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD,
    maxRetriesPerRequest: parseInt(process.env.REDIS_MAX_RETRIES) || 3,
    retryStrategy: (times) => {
      return Math.min(times * 200, 3000);
    },
    enableCluster: process.env.REDIS_ENABLE_CLUSTER === "true" || false,
    clusterNodes: process.env.REDIS_CLUSTER_NODES
      ? JSON.parse(process.env.REDIS_CLUSTER_NODES)
      : [
          { host: "redis-node-1", port: 6379 },
          { host: "redis-node-2", port: 6379 },
          { host: "redis-node-3", port: 6379 },
        ],
    clusterOptions: {
      maxRedirections:
        parseInt(process.env.REDIS_CLUSTER_MAX_REDIRECTIONS) || 16,
      scaleReads: process.env.REDIS_CLUSTER_SCALE_READS || "all",
      readOnly: process.env.REDIS_CLUSTER_READ_ONLY === "true" || false,
    },
  },
  queue: {
    // Bull queue settings
    settings: {
      stalledInterval: 60000, // Check for stalled jobs every minute
      maxStalledCount: 2, // Allow 2 stalls before marking as failed
      guardInterval: 5000, // How often check for completed jobs
      retryProcessDelay: 5000, // Delay between job retries
      lockDuration: 300000, // Lock duration of 5 minutes for long jobs
      lockRenewTime: 150000, // Renew lock every 2.5 minutes
      timeout: 60000, // 60 second timeout for all jobs
      drainDelay: 5, // Minimal delay between retries in case of network issues
    },
    // Job processing limits
    limits: {
      maxActive: 5, // Maximum number of jobs that can be processing at once
      maxConcurrent: 3, // Maximum number of concurrent jobs per worker
    },
    // Cleanup settings
    cleanup: {
      interval: 3600000, // 1 hour in milliseconds
      completedTTL: 3600000, // Keep completed jobs for 1 hour
      failedTTL: 86400000, // Keep failed jobs for 24 hours (for debugging)
    },
    // Throttling configuration to prevent queue flooding
    throttling: {
      maxJobsPerUser: parseInt(process.env.MAX_JOBS_PER_USER) || 5,
      maxConcurrentJobsPerUser:
        parseInt(process.env.MAX_CONCURRENT_JOBS_PER_USER) || 5,
      jobCooldownMS: parseInt(process.env.JOB_COOLDOWN_MS) || 0,
    },
  },
  twitter: {
    maxTweets: parseInt(process.env.MAX_TWEETS) || 500,
    maxRetries: parseInt(process.env.MAX_RETRIES) || 2,
    retryDelay: parseInt(process.env.RETRY_DELAY) || 5000,
    minDelay: parseInt(process.env.MIN_DELAY) || 1000,
    maxDelay: parseInt(process.env.MAX_DELAY) || 3000,
  },
};
