"server-only"

import { getPrivateEnv } from "../getPrivateEnv"

export async function checkScrapeJobStatus(jobId: string) {
  try {
    const GO_API_URL = getPrivateEnv("NEXT_PUBLIC_GO_API_URL")

    if (!GO_API_URL) {
      throw new Error("Missing GO_API_URL environment variable")
    }

    const response = await fetch(
      `${GO_API_URL}/twitter-scraper/jobs/${jobId}`,
      {
        headers: {
          "Content-Type": "application/json",
        },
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
