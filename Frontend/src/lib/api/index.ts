/**
 * API Service for Squib
 *
 * This file centralizes all API service functions and provides a consistent interface for making API calls.
 * It handles environment-specific URLs and provides robust error handling.
 */

import {
  getCommonHeaders,
  handleApiError,
  parseApiResponse,
  logApiCall,
} from "./utils"
import { API_ENDPOINTS } from "./endpoints"
import {
  ApiResponse,
  TwitterScraperJobRequest,
  TwitterScraperJobResponse,
  TwitterScraperJobStatus,
  UserAgentCreateRequest,
  UserAgentUpdateRequest,
  UserAgentStatusResponse,
  AgentCreateRequest,
  TweetActionResponse,
  CharacterData,
} from "./types"
import { fetchWithAuthClient } from "../utils/supabase/fetchWithAuthClient"

// API request functions
export const apiService = {
  // Twitter scraper functions
  twitterScraper: {
    createJob: async (
      username: string,
      websites: string[] = []
    ): Promise<TwitterScraperJobResponse> => {
      try {
        const requestData = { username, websites } as TwitterScraperJobRequest
        logApiCall(
          "POST",
          API_ENDPOINTS.TWITTER_SCRAPER.JOBS_PROXY,
          requestData
        )

        const response = await fetch(API_ENDPOINTS.TWITTER_SCRAPER.JOBS_PROXY, {
          method: "POST",
          headers: getCommonHeaders(),
          body: JSON.stringify(requestData),
        })

        return await parseApiResponse<TwitterScraperJobResponse>(response)
      } catch (error) {
        throw handleApiError(error, "twitterScraper.createJob")
      }
    },

    getJob: async (
      jobId: string
    ): Promise<{ data: TwitterScraperJobStatus }> => {
      try {
        const endpoint = API_ENDPOINTS.TWITTER_SCRAPER.JOB_BY_ID_PROXY(jobId)
        logApiCall("GET", endpoint)

        const response = await fetch(endpoint, {
          method: "GET",
          headers: getCommonHeaders(),
        })

        return await parseApiResponse<{ data: TwitterScraperJobStatus }>(
          response
        )
      } catch (error) {
        throw handleApiError(error, "twitterScraper.getJob")
      }
    },
  },

  // User agent functions
  userAgent: {
    create: async (
      agentData: UserAgentCreateRequest,
      userId: string
    ): Promise<ApiResponse<{ agentId: string }>> => {
      try {
        logApiCall("POST", API_ENDPOINTS.USER_AGENT.CREATE, { userId })

        const response = await fetchWithAuthClient(
          API_ENDPOINTS.USER_AGENT.CREATE,
          {
            method: "POST",
            headers: getCommonHeaders(),
            body: JSON.stringify(agentData),
          }
        )

        return await parseApiResponse<ApiResponse<{ agentId: string }>>(
          response
        )
      } catch (error) {
        throw handleApiError(error, "userAgent.create")
      }
    },

    start: async (
      agentId: string,
      userId: string
    ): Promise<ApiResponse<any>> => {
      try {
        logApiCall("POST", API_ENDPOINTS.USER_AGENT.START(agentId), { agentId })

        const response = await fetchWithAuthClient(
          API_ENDPOINTS.USER_AGENT.START(agentId),
          {
            method: "POST",
            headers: getCommonHeaders(),
          }
        )

        return await parseApiResponse<ApiResponse<any>>(response)
      } catch (error) {
        throw handleApiError(error, "userAgent.start")
      }
    },

    stop: async (
      agentId: string,
      userId: string
    ): Promise<ApiResponse<any>> => {
      try {
        logApiCall("POST", API_ENDPOINTS.USER_AGENT.STOP(agentId), { agentId })

        const response = await fetchWithAuthClient(
          API_ENDPOINTS.USER_AGENT.STOP(agentId),
          {
            method: "POST",
            headers: getCommonHeaders(),
          }
        )

        return await parseApiResponse<ApiResponse<any>>(response)
      } catch (error) {
        throw handleApiError(error, "userAgent.stop")
      }
    },
    getById: async (
      agentId: string,
      userId: string
    ): Promise<ApiResponse<UserAgentCreateRequest>> => {
      try {
        const endpoint = API_ENDPOINTS.USER_AGENT.GET_BY_ID(agentId)
        logApiCall("GET", endpoint, { userId })

        const response = await fetchWithAuthClient(endpoint, {
          method: "GET",
          headers: getCommonHeaders(),
        })

        return await parseApiResponse<ApiResponse<UserAgentCreateRequest>>(
          response
        )
      } catch (error) {
        throw handleApiError(error, "userAgent.getById")
      }
    },

    update: async (
      agentId: string,
      agentData: UserAgentUpdateRequest,
      userId: string
    ): Promise<ApiResponse<{ success: boolean }>> => {
      try {
        const endpoint = API_ENDPOINTS.USER_AGENT.UPDATE(agentId)
        logApiCall("POST", endpoint, { userId, agentId })

        const response = await fetchWithAuthClient(endpoint, {
          method: "POST",
          headers: getCommonHeaders(),
          body: JSON.stringify(agentData),
        })

        return await parseApiResponse<ApiResponse<{ success: boolean }>>(
          response
        )
      } catch (error) {
        throw handleApiError(error, "userAgent.update")
      }
    },

    getStatus: async (
      agentIds: string | string[]
    ): Promise<UserAgentStatusResponse> => {
      try {
        const endpoint = API_ENDPOINTS.USER_AGENT.STATUS(agentIds)
        logApiCall("GET", endpoint, {
          agentIds: Array.isArray(agentIds) ? agentIds.join(",") : agentIds,
        })

        const response = await fetchWithAuthClient(endpoint, {
          method: "GET",
          headers: getCommonHeaders(),
        })

        return await parseApiResponse<UserAgentStatusResponse>(response)
      } catch (error) {
        throw handleApiError(error, "userAgent.getStatus")
      }
    },
  },

  // Agent functions
  agent: {
    create: async (
      agentConfig: AgentCreateRequest
    ): Promise<ApiResponse<{ agentId: string }>> => {
      try {
        logApiCall("POST", API_ENDPOINTS.AGENT.CREATE)

        const response = await fetchWithAuthClient(API_ENDPOINTS.AGENT.CREATE, {
          method: "POST",
          headers: getCommonHeaders(),
          body: JSON.stringify(agentConfig),
        })

        return await parseApiResponse<ApiResponse<{ agentId: string }>>(
          response
        )
      } catch (error) {
        throw handleApiError(error, "agent.create")
      }
    },

    delete: async (
      agentId: string
    ): Promise<ApiResponse<{ success: boolean }>> => {
      try {
        const endpoint = API_ENDPOINTS.AGENT.DELETE(agentId)
        logApiCall("DELETE", endpoint, { agentId })

        const response = await fetchWithAuthClient(endpoint, {
          method: "DELETE",
          headers: getCommonHeaders(),
        })

        return await parseApiResponse<ApiResponse<{ success: boolean }>>(
          response
        )
      } catch (error) {
        throw handleApiError(error, "agent.delete")
      }
    },
  },

  // Tweet functions
  tweets: {
    pending: {
      approve: async (actionId: string): Promise<TweetActionResponse> => {
        try {
          const endpoint = API_ENDPOINTS.TWEETS.PENDING.APPROVE(actionId)
          logApiCall("POST", endpoint, { actionId })

          const response = await fetchWithAuthClient(endpoint, {
            method: "POST",
            headers: getCommonHeaders(),
          })

          return await parseApiResponse<TweetActionResponse>(response)
        } catch (error) {
          throw handleApiError(error, "tweets.pending.approve")
        }
      },
    },
  },

  // Character functions (for evaluation)
  character: {
    create: async (
      characterData: Partial<CharacterData>
    ): Promise<{ characterId: string }> => {
      try {
        logApiCall("POST", API_ENDPOINTS.CHARACTER.CREATE)

        const response = await fetch(API_ENDPOINTS.CHARACTER.CREATE, {
          method: "POST",
          headers: getCommonHeaders(),
          body: JSON.stringify(characterData),
        })

        return await parseApiResponse<{ characterId: string }>(response)
      } catch (error) {
        throw handleApiError(error, "character.create")
      }
    },

    evaluate: async (
      characterId: string
    ): Promise<
      Array<{
        content: string
        tone: string
        purpose: string
        styleTechniques: string[]
      }>
    > => {
      try {
        logApiCall("POST", API_ENDPOINTS.CHARACTER.EVALUATE, { characterId })

        const response = await fetch(API_ENDPOINTS.CHARACTER.EVALUATE, {
          method: "POST",
          headers: getCommonHeaders(),
          body: JSON.stringify({ characterId }),
        })

        return await parseApiResponse<
          Array<{
            content: string
            tone: string
            purpose: string
            styleTechniques: string[]
          }>
        >(response)
      } catch (error) {
        throw handleApiError(error, "character.evaluate")
      }
    },

    update: async (updateData: {
      characterData: Partial<CharacterData>
      feedback?: {
        acceptedPosts: Array<{
          postId: number
          postContent: string
          status: string
          metaData: string[]
          evaluationPrompt: string
          tone?: string
          purpose?: string
          styleTechniques?: string[]
        }>
        rejectedPosts: Array<{
          postId: number
          postContent: string
          status: string
          metaData: string[]
          evaluationPrompt: string
          tone?: string
          purpose?: string
          styleTechniques?: string[]
        }>
        improvements: Array<{
          post:
            | {
                content: string
                tone: string
                purpose: string
                styleTechniques: string[]
              }
            | undefined
          metadata: string[]
          feedback: string
        }>
      }
      characterId: string
    }): Promise<Partial<CharacterData>> => {
      try {
        logApiCall("POST", API_ENDPOINTS.CHARACTER.UPDATE)

        const response = await fetch(API_ENDPOINTS.CHARACTER.UPDATE, {
          method: "POST",
          headers: getCommonHeaders(),
          body: JSON.stringify(updateData),
        })

        return await parseApiResponse<Partial<CharacterData>>(response)
      } catch (error) {
        throw handleApiError(error, "character.update")
      }
    },
  },
}

export default apiService
