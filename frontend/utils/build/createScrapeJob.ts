"use client"

import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { scrapeSchema } from "@/schemas/admin/actions"
import { AGENT_NEW_SCRAPE_URL } from "@/constants/api"
import { z } from "zod"

export async function createScrapeJob(data: z.infer<typeof scrapeSchema>) {
  const parsedResult = scrapeSchema.safeParse(data)

  if (!parsedResult.success) {
    return { data: null, error: parsedResult.error.message }
  }

  const { username, websites, name } = parsedResult.data

  try {
    const response = await fetchWithAuthClient(AGENT_NEW_SCRAPE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, websites, name }),
    })

    if (!response.ok) {
      return { data: null, error: "Failed to create scrape job" }
    }

    return {
      data: true,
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
