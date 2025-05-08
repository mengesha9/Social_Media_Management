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

    const responseData = await response.json()

    console.log("Create Scrape Job Response: ", responseData)

    const jobId = responseData.data?.jobId

    if (!jobId) {
      return { data: null, error: "No job ID returned from API" }
    }

    return {
      data: jobId,
      error: null,
    }
  } catch (error) {
    console.error("Error creating scrape job:", error)
    return {
      data: null,
      error:
        error instanceof Error ? error.message : "Failed to create scrape job",
    }
  }
}
