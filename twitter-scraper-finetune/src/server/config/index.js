import dotenv from "dotenv"

dotenv.config()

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
    },
    // Job processing limits
    limits: {
      maxActive: 1, // Maximum number of jobs that can be processing at once
      maxConcurrent: 1, // Maximum number of concurrent jobs per worker
    },
  },
  twitter: {
    maxTweets: parseInt(process.env.MAX_TWEETS) || 50000,
    maxRetries: parseInt(process.env.MAX_RETRIES) || 5,
    retryDelay: parseInt(process.env.RETRY_DELAY) || 5000,
    minDelay: parseInt(process.env.MIN_DELAY) || 1000,
    maxDelay: parseInt(process.env.MAX_DELAY) || 3000,
  },
}
