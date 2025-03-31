/**
 * API Endpoints for Squib
 *
 * This file centralizes all API endpoints and provides a consistent interface for all API calls.
 */

import { getApiBaseUrl } from "./utils"

// API endpoints organized by service
export const API_ENDPOINTS = {
  // Twitter scraper endpoints
  TWITTER_SCRAPER: {
    // Direct API endpoints
    JOBS: `${getApiBaseUrl()}/twitter-scraper/jobs`,
    JOB_BY_ID: (jobId: string) =>
      `${getApiBaseUrl()}/twitter-scraper/jobs/${jobId}`,

    // Proxy endpoints that handle floating-point progress issues
    JOBS_PROXY: `/api/proxy/twitter-scraper/jobs`,
    JOB_BY_ID_PROXY: (jobId: string) => `/api/proxy/twitter-scraper/${jobId}`,
  },

  // User agent endpoints
  USER_AGENT: {
    CREATE: `${getApiBaseUrl()}/user/agent/create`,
    START: (agentId: string) =>
      `${getApiBaseUrl()}/user/agent/${agentId}/start`,
    STOP: (agentId: string) => `${getApiBaseUrl()}/user/agent/${agentId}/stop`,
    GET_BY_ID: (agentId: string) => `${getApiBaseUrl()}/user/agent/${agentId}`,
    UPDATE: (agentId: string) => `${getApiBaseUrl()}/user/agent/${agentId}`,
    STATUS: (agentIds: string | string[]) => {
      const queryParam = Array.isArray(agentIds) ? agentIds.join(",") : agentIds
      return `${getApiBaseUrl()}/user/agents/status?agentIds=${queryParam}`
    },
  },

  // Agent endpoints
  AGENT: {
    CREATE: `${getApiBaseUrl()}/agent`,
    DELETE: (agentId: string) => `${getApiBaseUrl()}/agent/${agentId}`,
  },

  // Tweet endpoints
  TWEETS: {
    PENDING: {
      APPROVE: (actionId: string) =>
        `${getApiBaseUrl()}/tweets/pending/${actionId}/approve`,
    },
  },

  // Character endpoints (for evaluation)
  CHARACTER: {
    CREATE: `/api/character/create`,
    EVALUATE: `/api/character/eval`,
    UPDATE: `/api/character/update`,
  },
}
