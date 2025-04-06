"use server"

import { db } from "@/db"
import { charactersTable } from "@/db/schema"
import { eq } from "drizzle-orm"
import {
  CharacterSchema,
  InspirationSchema,
  SocialSchema,
} from "../hooks/build/types"
import { getServerEnvVar } from "../utils/env"
import { getUserData } from "../utils/supabase/getUserData"
import { AgentSchema } from "./types/agent"
import { onFetch } from "./utils/onFetch"

export async function createScrapeJob(
  data: Partial<SocialSchema> & InspirationSchema
) {
  const { username, twitterAccount, websites } = data

  const usernameToUse =
    twitterAccount && twitterAccount.length > 0 ? twitterAccount[0] : username

  try {
    const requestData = {
      username: usernameToUse,
      websites: websites || [],
    }

    console.log("requestData", requestData)

    const GO_API_URL = await getServerEnvVar("NEXT_PUBLIC_GO_API_URL")

    if (!GO_API_URL) {
      throw new Error("Missing GO_API_URL environment variable")
    }

    const response = await onFetch(`${GO_API_URL}/twitter-scraper/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestData),
    })

    if (!response.ok) {
      throw new Error("Failed to create scrape job")
    }

    const data = await response.json()

    return {
      success: true,
      data: {
        jobId: data.jobId,
      },
    }
  } catch (error) {
    console.error(error)

    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to create scrape job",
    }
  }
}

export async function checkScrapeJobStatus(jobId: string) {
  try {
    const GO_API_URL = await getServerEnvVar("NEXT_PUBLIC_GO_API_URL")

    if (!GO_API_URL) {
      throw new Error("Missing GO_API_URL environment variable")
    }

    const response = await onFetch(
      `${GO_API_URL}/twitter-scraper/jobs/${jobId}`,
      {
        method: "GET",
      }
    )

    if (!response.ok) {
      throw new Error("Failed to check scrape job status")
    }

    const data = await response.json()

    return {
      success: true,
      data: data,
    }
  } catch (error) {
    console.error(error)

    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to check scrape job",
    }
  }
}

export async function getModifyData(agentId: string): Promise<{
  success: boolean
  error?: string
  data?: {
    character: CharacterSchema
    agent: AgentSchema
  }
}> {
  if (!agentId) {
    return {
      success: false,
      error: "Agent ID is required",
    }
  }

  try {
    const userResponse = await getUserData({
      withAgents: true,
      withSubscriptions: false,
      withAgentRuntimeSessions: false,
      withOngoingAgentRuntimeSessions: false,
    })

    if (!userResponse.success || !userResponse.data) {
      throw new Error(userResponse.error || "User not found")
    }

    if (!userResponse.data.agents) {
      throw new Error("No agents found")
    }

    const agent = userResponse.data.agents.find(
      (agent) => agent.id === agentId
    )

    if (!agent) {
      throw new Error("Agent not found")
    }

    // const agent = await db.query.agentsTable.findFirst({
    //   where: eq(agentsTable.id, agentId),
    // })

    // if (!agent) {
    //   throw new Error("Agent not found")
    // }

    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.id, agent.characterId as string),
    })

    if (!character) {
      throw new Error("Character not found")
    }

    return {
      success: true,
      data: {
        character: character,
        agent: agent as AgentSchema,
      },
    }
  } catch (error) {
    console.error(error)

    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to get modify data",
    }
  }
}
