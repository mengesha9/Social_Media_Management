import Queue from "bull"
import { config } from "../config/index.js"

// Create queues
export const scraperQueue = new Queue("scraper", {
  redis: {
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
  },
  settings: {
    ...config.queue.settings,
  },
})

export const rateLimitQueue = new Queue("rateLimit", {
  redis: {
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
  },
  settings: {
    ...config.queue.settings,
  },
})

export const analyticsQueue = new Queue("analytics", {
  redis: {
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
  },
  settings: {
    ...config.queue.settings,
  },
})

export const fallbackQueue = new Queue("fallback", {
  redis: {
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
  },
  settings: {
    ...config.queue.settings,
  },
})

export const rawAnalyticsQueue = new Queue("raw-analytics", {
  redis: {
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
  },
  settings: {
    ...config.queue.settings,
  },
})

// Queue event handlers
const queues = [
  scraperQueue,
  rateLimitQueue,
  analyticsQueue,
  fallbackQueue,
  rawAnalyticsQueue,
]

queues.forEach((queue) => {
  queue.on("error", (error) => {
    console.error(`Queue ${queue.name} error:`, error)
  })

  queue.on("waiting", (jobId) => {
    console.log(`Job ${jobId} is waiting in queue ${queue.name}`)
  })

  queue.on("active", (job) => {
    console.log(`Job ${job.id} is active in queue ${queue.name}`)
  })

  queue.on("completed", (job) => {
    console.log(`Job ${job.id} completed in queue ${queue.name}`)
  })

  queue.on("failed", (job, error) => {
    console.error(`Job ${job.id} failed in queue ${queue.name}:`, error)
  })

  queue.on("stalled", (job) => {
    console.warn(`Job ${job.id} stalled in queue ${queue.name}`)
  })
})
