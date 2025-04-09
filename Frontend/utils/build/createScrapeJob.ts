"use client"

import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

export async function createScrapeJob(data: {
  username: string
  websites: string[]
}) {
  const { username, websites } = data

  try {
    const requestData = {
      username: username,
      websites: websites || [],
    }

    const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

    if (!GO_API_URL) {
      return { data: null, error: "Missing GO_API_URL environment variable" }
    }

    const response = await fetchWithAuthClient(
      `${GO_API_URL}/twitter-scraper/jobs`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestData),
      }
    )

    if (!response.ok) {
      return { data: null, error: "Failed to create scrape job" }
    }

    const data = await response.json()

    console.log("Scrape Job Data: ", data)

    return {
      data: data.jobId,
      error: null,
    }
  } catch (error) {
    console.error(error)

    return {
      data: null,
      error:
        error instanceof Error ? error.message : "Failed to create scrape job",
    }
  }
}
