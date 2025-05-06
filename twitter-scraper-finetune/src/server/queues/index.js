import Queue from "bull";
import Redis from "ioredis";
import { config } from "../config/index.js";

const SHARED_HASH_TAG_PREFIX = "{ts_queues}"; // Shared hash tag for all queues

// Shared Redis Cluster client instances
let mainClusterClient = null;
let subscriberClusterClient = null;
let mainStandardClient = null;
let subscriberStandardClient = null;

function createRedisClient(type) {
  const clientOptions = {
    maxRetriesPerRequest:
      type === "subscriber" || type === "bclient"
        ? null
        : config.redis.maxRetriesPerRequest,
    // Explicitly false for cluster node connections, main cluster instance handles readiness
    enableReadyCheck: config.redis.enableCluster ? false : (type !== "subscriber" && type !== "bclient"),
    retryStrategy: config.redis.retryStrategy,
  };

  const baseRedisOptions = {
    password: config.redis.password,
    ...clientOptions,
  };

  if (config.redis.enableCluster) {
    const clusterNodeConfig = config.redis.clusterNodes;
    const clusterSpecificOptions = {
      redisOptions: baseRedisOptions,
      clusterRetryStrategy: (times) => { // Standard cluster retry
        return Math.min(times * 200, 3000);
      },
      slotAlgorithm: 'default', // Explicitly set the slot algorithm
      // Note: previous spread of ...config.redis.clusterOptions was removed in a prior step
    };

    if (type === "subscriber") {
      if (!subscriberClusterClient) {
        console.log(
          "Creating SHARED Redis Cluster client for SUBSCRIBER connection"
        );
        subscriberClusterClient = new Redis.Cluster(
          clusterNodeConfig,
          clusterSpecificOptions
        );
      }
      return subscriberClusterClient;
    } else { // 'client', 'bclient', 'default'
      if (!mainClusterClient) {
        console.log(
          "Creating SHARED Redis Cluster client for MAIN (client/bclient/default) connection"
        );
        mainClusterClient = new Redis.Cluster(
          clusterNodeConfig,
          clusterSpecificOptions
        );
      }
      return mainClusterClient;
    }
  } else {
    // Standard (non-cluster) client sharing
    const standardClientNodeConfig = {
      host: config.redis.host,
      port: config.redis.port,
      ...baseRedisOptions, // Includes password and typeSpecificOptions
    };
    if (type === "subscriber") {
      if (!subscriberStandardClient) {
        console.log(
          "Creating SHARED standard Redis client for SUBSCRIBER connection"
        );
        subscriberStandardClient = new Redis(standardClientNodeConfig);
      }
      return subscriberStandardClient;
    } else { // 'client', 'bclient', 'default'
      if (!mainStandardClient) {
        console.log(
          "Creating SHARED standard Redis client for MAIN (client/bclient/default) connection"
        );
        mainStandardClient = new Redis(standardClientNodeConfig);
      }
      return mainStandardClient;
    }
  }
}

function createQueue(queueNameSuffix, customSettings = {}) {
  const queue = new Queue(queueNameSuffix, {
    prefix: SHARED_HASH_TAG_PREFIX,
    createClient: function (type) { // Bull will pass 'client', 'subscriber', or 'bclient'
      return createRedisClient(type);
    },
    settings: {
      ...config.queue.settings,
      ...customSettings,
    },
  });

  return queue;
}

export const scraperQueue = createQueue("scraper");
export const rateLimitQueue = createQueue("rateLimit", { timeout: 10000 });
export const analyticsQueue = createQueue("analytics");
export const fallbackQueue = createQueue("fallback");
export const rawAnalyticsQueue = createQueue("raw-analytics");

const queueHealthMetrics = {
  status: "healthy",
  lastHealthCheck: Date.now(),
  queueStats: {},
  slowJobThreshold: 30000,
};

// Queue event handlers
const queues = [
  scraperQueue,
  rateLimitQueue,
  analyticsQueue,
  fallbackQueue,
  rawAnalyticsQueue,
];

const cleanupOldJobs = async (queue) => {
  try {
    const startTime = Date.now();
    console.log(`Starting cleanup for queue ${queue.name}`);

    const completedJobs = await queue.getCompleted(0, 1000);
    const failedJobs = await queue.getFailed(0, 1000);

    let cleanedCompleted = 0;
    let cleanedFailed = 0;

    const batchSize = 50;

    for (let i = 0; i < completedJobs.length; i += batchSize) {
      const batch = completedJobs.slice(i, i + batchSize);
      const jobsToRemove = batch.filter(
        (job) =>
          job &&
          job.finishedOn &&
          Date.now() - job.finishedOn > config.queue.cleanup.completedTTL
      );

      if (jobsToRemove.length > 0) {
        await Promise.all(jobsToRemove.map((job) => job.remove()));
        cleanedCompleted += jobsToRemove.length;
      }

      if (i + batchSize < completedJobs.length) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    for (let i = 0; i < failedJobs.length; i += batchSize) {
      const batch = failedJobs.slice(i, i + batchSize);
      const jobsToRemove = batch.filter(
        (job) =>
          job &&
          job.finishedOn &&
          Date.now() - job.finishedOn > config.queue.cleanup.failedTTL
      );

      if (jobsToRemove.length > 0) {
        await Promise.all(jobsToRemove.map((job) => job.remove()));
        cleanedFailed += jobsToRemove.length;
      }

      if (i + batchSize < failedJobs.length) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    console.log(
      `Cleaned up ${cleanedCompleted} completed and ${cleanedFailed} failed jobs in queue ${queue.name} (took ${Date.now() - startTime}ms)`
    );
  } catch (error) {
    console.error(`Error cleaning up queue ${queue.name}:`, error);
    queueHealthMetrics.status = "degraded";
  }
};

const CLEANUP_INTERVAL = config.queue.cleanup?.interval || 3600000;
const cleanupIntervalId = setInterval(() => {
  if (queueHealthMetrics.status === "degraded") {
    console.warn("Skipping queue cleanup due to degraded queue health");
    return;
  }

  queues.forEach((queue, index) => {
    setTimeout(() => cleanupOldJobs(queue), index * 5000);
  });
}, CLEANUP_INTERVAL);

setTimeout(() => {
  queues.forEach((queue, index) => {
    setTimeout(() => cleanupOldJobs(queue), index * 5000);
  });
}, 30000);

const monitorQueueHealth = async () => {
  try {
    const queuePromises = queues.map(async (queue) => {
      try {
        const [waiting, active, completed, failed] = await Promise.all([
          queue.getWaitingCount(),
          queue.getActiveCount(),
          queue.getCompletedCount(),
          queue.getFailedCount(),
        ]);

        return {
          name: queue.name,
          waiting,
          active,
          completed,
          failed,
          healthy: true,
        };
      } catch (error) {
        console.error(`Error getting stats for queue ${queue.name}:`, error);
        return {
          name: queue.name,
          error: error.message,
          healthy: false,
        };
      }
    });

    const results = await Promise.all(queuePromises);

    queueHealthMetrics.lastHealthCheck = Date.now();
    queueHealthMetrics.queueStats = results.reduce((acc, stat) => {
      acc[stat.name] = stat;
      return acc;
    }, {});

    const overallHealth = results.every((r) => r.healthy)
      ? "healthy"
      : "degraded";

    if (queueHealthMetrics.status !== overallHealth) {
      console.log(
        `Queue health status changed from ${queueHealthMetrics.status} to ${overallHealth}`
      );
      queueHealthMetrics.status = overallHealth;
    }

    const totalActive = results.reduce(
      (sum, stat) => sum + (stat.active || 0),
      0
    );
    if (totalActive > 0) {
      console.log(
        `Queue status: ${results
          .map(
            (q) =>
              `${q.name}(waiting:${q.waiting},active:${q.active},failed:${q.failed})`
          )
          .join(", ")}`
      );
    }
  } catch (error) {
    console.error("Failed to monitor queue health:", error);
    queueHealthMetrics.status = "degraded";
  }
};

const healthCheckIntervalId = setInterval(monitorQueueHealth, 60000);

monitorQueueHealth();

const checkForStuckJobs = async () => {
  if (queueHealthMetrics.status === "degraded") {
    console.warn("Skipping stuck job check due to degraded queue health");
    return;
  }

  for (const queue of queues) {
    try {
      const activeJobs = await queue.getActive();

      if (activeJobs.length === 0) continue;

      const currentTime = Date.now();
      const timeoutMS =
        queue.settings?.timeout || config.queue.settings.timeout || 60000;

      for (const job of activeJobs) {
        const jobStartTime = job.processedOn;
        const jobRunTime = jobStartTime ? currentTime - jobStartTime : 0;

        if (jobRunTime > queueHealthMetrics.slowJobThreshold) {
          console.warn(
            `Job ${job.id} in ${queue.name} has been running for ${jobRunTime}ms, which exceeds the slow job threshold`
          );
        }

        if (jobStartTime && jobRunTime > timeoutMS) {
          console.warn(
            `Job ${job.id} in ${queue.name} has been active for ${jobRunTime}ms, exceeded timeout of ${timeoutMS}ms`
          );

          try {
            const jobData = job.data;
            const jobInfo = {
              id: job.id,
              queue: queue.name,
              type: job.name,
              username: jobData.username,
              startedAt: new Date(jobStartTime).toISOString(),
              runtime: `${(jobRunTime / 1000).toFixed(1)}s`,
            };

            console.error(`Timing out stuck job: ${JSON.stringify(jobInfo)}`);

            await job.moveToFailed(
              {
                message: `Job timed out after ${(jobRunTime / 1000).toFixed(1)}s (limit: ${(timeoutMS / 1000).toFixed(1)}s)`,
              },
              true
            );

            console.log(
              `Successfully marked job ${job.id} as failed due to timeout`
            );
          } catch (failError) {
            console.error(`Failed to handle stuck job ${job.id}:`, failError);
          }
        }
      }
    } catch (error) {
      console.error(
        `Error checking stuck jobs for queue ${queue.name}:`,
        error
      );
    }
  }
};

const stuckJobCheckIntervalId = setInterval(checkForStuckJobs, 15000);

setTimeout(checkForStuckJobs, 15000);

function cleanupQueuesOnShutdown() {
  console.log("Starting graceful shutdown of job queues...");

  clearInterval(cleanupIntervalId);
  clearInterval(healthCheckIntervalId);
  clearInterval(stuckJobCheckIntervalId);

  const closePromises = queues.map((queue) =>
    queue
      .close()
      .then(() => console.log(`Queue ${queue.name} closed successfully`))
      .catch((err) => console.error(`Error closing queue ${queue.name}:`, err))
  );

  return Promise.all(closePromises)
    .then(() => console.log("All queues closed successfully"))
    .catch((err) => console.error("Error during queue shutdown:", err));
}

process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down queues...");
  await cleanupQueuesOnShutdown();
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("SIGINT received, shutting down queues...");
  await cleanupQueuesOnShutdown();
  process.exit(0);
});

queues.forEach((queue) => {
  queue.on("error", (error) => {
    console.error(`Queue ${queue.name} error:`, error);

    queueHealthMetrics.status = "degraded";
  });

  queue.on("waiting", (jobId) => {
    console.log(`Job ${jobId} is waiting in queue ${queue.name}`);
  });

  queue.on("active", (job) => {
    console.log(`Job ${job.id} is active in queue ${queue.name}`);
  });

  queue.on("completed", async (job, result) => {
    const processingTime = job.finishedOn - job.processedOn;
    console.log(
      `Job ${job.id} completed in queue ${queue.name} in ${processingTime}ms`
    );

    if (job.data && job.data.userId) {
      console.log(`Job ${job.id} completed for user ${job.data.userId}`);
    }

    if (processingTime > queueHealthMetrics.slowJobThreshold) {
      console.log(
        `Job ${job.id} was slow (${processingTime}ms): ${JSON.stringify({
          type: job.name,
          username: job.data.username,
          status: result.status || "unknown",
        })}`
      );
    }

    if (config.queue.cleanup) {
      try {
        const jobId = job.id;
        await queue.getJobCounts().then(async () => {
          try {
            await job.keepCompletedJobs(config.queue.cleanup.completedTTL);
          } catch (err) {
            console.log(`Using fallback TTL method for job ${jobId}`);
            const client = await queue.client;
            const jobKey = queue.toKey(jobId);
            await client.expire(
              jobKey,
              Math.floor(config.queue.cleanup.completedTTL / 1000)
            );
          }
        });
      } catch (err) {
        console.error(`Error setting TTL for completed job ${job.id}: ${err}`);
      }
    }
  });

  queue.on("failed", async (job, error) => {
    console.error(`Job ${job.id} failed in queue ${queue.name}:`, error);

    if (job && job.data && job.data.userId) {
      console.log(`Job ${job.id} failed for user ${job.data.userId}`);
    }

    if (job && job.data) {
      console.error(
        `Failed job data:`,
        JSON.stringify(
          {
            jobId: job.id,
            queue: queue.name,
            data: job.data,
            errorMessage: error.message,
            failedAt: new Date().toISOString(),
          },
          null,
          2
        )
      );
    }

    if (config.queue.cleanup && job) {
      try {
        const jobId = job.id;
        await queue.getJobCounts().then(async () => {
          try {
            await job.keepFailedJobs(config.queue.cleanup.failedTTL);
          } catch (err) {
            console.log(`Using fallback TTL method for failed job ${jobId}`);
            const client = await queue.client;
            const jobKey = queue.toKey(jobId);
            await client.expire(
              jobKey,
              Math.floor(config.queue.cleanup.failedTTL / 1000)
            );
          }
        });
      } catch (err) {
        console.error(`Error setting TTL for failed job ${job.id}: ${err}`);
      }
    }
  });

  queue.on("stalled", async (job) => {
    console.warn(`Job ${job.id} stalled in queue ${queue.name}`);

    if (job && job.data && job.data.userId) {
      console.log(`Stalled job ${job.id} for user ${job.data.userId}`);
    }

    if (job && job.data) {
      console.warn(
        `Stalled job data: ${JSON.stringify({
          id: job.id,
          queue: queue.name,
          type: job.name,
          username: job.data.username,
        })}`
      );
    }
  });
});
