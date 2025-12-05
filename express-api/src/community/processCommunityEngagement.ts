import logger from "@squib/logger"
import { Request, Response } from "express"

async function callSigmaEndpoint(endpoint: string, data: any, timeoutMs: number = 60000) {
  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    throw new Error("Sigma configuration missing")
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${sigmaUrl}${endpoint}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
      signal: controller.signal,
    })

    clearTimeout(timeoutId)

    if (!response.ok) {
      const errorBody = await response.text()
      throw new Error(
        `Sigma endpoint ${endpoint} failed with status ${response.status}: ${errorBody}`,
      )
    }

    return await response.json()
  } catch (error) {
    clearTimeout(timeoutId)
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Request to ${endpoint} timed out after ${timeoutMs}ms`)
    }
    throw error
  }
}

export async function processCommunityEngagement(req: Request, res: Response) {
  try {
    const { platform } = req.body

    if (!platform || !["twitter", "linkedin"].includes(platform)) {
      return res.status(400).json({ error: "Invalid platform" })
    }

    logger.info(`Processing ${platform} community engagement...`)

    // Step 1: Discover new community posts
    const discoverResponse = await callSigmaEndpoint(
      "/community/discover-posts",
      { platform },
      60000, // 1 minute timeout
    )

    logger.info(`Discovered posts for ${platform}:`, discoverResponse)

    // Step 2: Schedule engagements for eligible agents
    const scheduleResponse = await callSigmaEndpoint(
      "/community/schedule-engagements",
      { platform },
      60000,
    )

    logger.info(`Scheduled engagements for ${platform}:`, scheduleResponse)

    // Step 3: Execute due engagements
    const executeResponse = await callSigmaEndpoint(
      "/community/execute-engagements",
      { platform },
      120000, // 2 minute timeout for execution
    )

    logger.info(`Executed engagements for ${platform}:`, executeResponse)

    return res.status(200).json({
      success: true,
      message: `Community engagement processed for ${platform}`,
      details: {
        discovered: discoverResponse,
        scheduled: scheduleResponse,
        executed: executeResponse,
      },
    })
  } catch (error) {
    logger.error("Error processing community engagement:", error)
    return res.status(500).json({
      error: "Failed to process community engagement",
      details: error instanceof Error ? error.message : "Unknown error",
    })
  }
}
