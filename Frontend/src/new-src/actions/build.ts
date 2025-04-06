"use server"

import { InspirationSchema, SocialSchema } from "../hooks/build/types"
import { getServerEnvVar } from "../utils/env"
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
