export const CONFIG = {
  manager: {
    healthCheckInterval: 120000,
    crashRetryDelay: [5000, 10000, 20000],
    maxStartRetries: 3,
  },
  lockManager: {
    heartbeatInterval: 30000,
    staleLockThreshold: 120000,
    lockCleanupInterval: 60000,
  },
  twitter: {
    // Set to true in development to immediately start actions without startup delay
    skipStartupDelay: process.env.NODE_ENV === "development", // not used rn
    fetchRetryDelay: 5 * 60 * 1000, // 5 minutes
    maxFetchRetries: 1, // Only retry once
  },
}
