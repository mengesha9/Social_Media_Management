import { rawAnalyticsQueue } from "../queues/index.js"
import { analyticsQueue } from "../queues/index.js"
import { AgentLogger } from "../../agents/utils/logger.js"
import { v4 as uuidv4 } from "uuid"

const logger = new AgentLogger("AnalyticsController")

const TIME_RANGES = {
  "24h": { hours: 24 },
  "7d": { days: 7 },
  "14d": { days: 14 },
  "30d": { days: 30 },
  "12m": { months: 12 },
}

export const submitRawAnalyticsJob = async (req, res) => {
  try {
    logger.info(`Received raw analytics request: ${JSON.stringify(req.body)}`)
    const { agentId, username, timeRange = "7d" } = req.body

    if (!username) {
      logger.warn("Request missing username")
      return res.status(400).json({
        status: "error",
        message: "Username is required",
      })
    }

    if (!TIME_RANGES[timeRange]) {
      logger.warn(`Invalid time range: ${timeRange}`)
      return res.status(400).json({
        status: "error",
        message: "Invalid time range. Valid ranges are: 24h, 7d, 14d, 30d, 12m",
      })
    }

    // Generate UUID for job
    const jobId = uuidv4()

    // Calculate date range - using current date as end date
    const endDate = new Date()
    const startDate = new Date(endDate) // Clone end date
    const range = TIME_RANGES[timeRange]

    // Subtract the appropriate time period
    if (range.hours) startDate.setHours(startDate.getHours() - range.hours)
    if (range.days) startDate.setDate(startDate.getDate() - range.days)
    if (range.months) startDate.setMonth(startDate.getMonth() - range.months)

    logger.info(
      `Calculated date range: ${startDate.toISOString()} to ${endDate.toISOString()}`
    )

    // Add job to queue with custom ID in the job options
    logger.info(
      `Adding raw analytics job to queue for ${username} with time range ${timeRange}`
    )
    const job = await rawAnalyticsQueue.add(
      "analyze",
      {
        username,
        agentId,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      },
      { jobId }
    )

    logger.success(`Job ${jobId} added successfully`)
    res.status(200).json({
      status: "success",
      jobId: jobId,
      message: "Raw analytics job submitted successfully",
      timeRange: {
        start: startDate,
        end: endDate,
        duration: timeRange,
      },
    })
  } catch (error) {
    logger.error("Failed to submit analytics job", error)
    res.status(500).json({
      status: "error",
      message: error.message,
    })
  }
}

export const submitAnalyticsJob = async (req, res) => {
  try {
    logger.info(`Received analytics request: ${JSON.stringify(req.body)}`)
    const { username, timeRange = "7d" } = req.body

    if (!username) {
      logger.warn("Request missing username")
      return res.status(400).json({
        status: "error",
        message: "Username is required",
      })
    }

    if (!TIME_RANGES[timeRange]) {
      logger.warn(`Invalid time range: ${timeRange}`)
      return res.status(400).json({
        status: "error",
        message: "Invalid time range. Valid ranges are: 24h, 7d, 14d, 30d, 12m",
      })
    }

    // Generate UUID for job
    const jobId = uuidv4()

    // Calculate date range - using current date as end date
    const endDate = new Date()
    const startDate = new Date(endDate) // Clone end date
    const range = TIME_RANGES[timeRange]

    // Subtract the appropriate time period
    if (range.hours) startDate.setHours(startDate.getHours() - range.hours)
    if (range.days) startDate.setDate(startDate.getDate() - range.days)
    if (range.months) startDate.setMonth(startDate.getMonth() - range.months)

    logger.info(
      `Calculated date range: ${startDate.toISOString()} to ${endDate.toISOString()}`
    )

    // Add job to queue with custom ID in the job options
    logger.info(
      `Adding analytics job to queue for ${username} with time range ${timeRange}`
    )
    const job = await analyticsQueue.add(
      "analyze",
      {
        username,
        timeRange,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      },
      { jobId }
    )

    logger.success(`Job ${jobId} added successfully`)
    res.status(200).json({
      status: "success",
      jobId: jobId,
      message: "Analytics job submitted successfully",
      timeRange: {
        start: startDate,
        end: endDate,
        duration: timeRange,
      },
    })
  } catch (error) {
    logger.error("Failed to submit analytics job", error)
    res.status(500).json({
      status: "error",
      message: error.message,
    })
  }
}

export const getAnalyticsStatus = async (req, res) => {
  try {
    const { jobId } = req.params
    const job = await analyticsQueue.getJob(jobId)

    if (!job) {
      return res.status(404).json({
        status: "error",
        message: "Job not found",
      })
    }

    const state = await job.getState()
    const progress = job._progress
    const result = job.returnvalue
    const failedReason = job.failedReason

    res.status(200).json({
      status: "success",
      data: {
        jobId: job.id,
        state,
        progress,
        result,
        failedReason,
      },
    })
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    })
  }
}

export const getAnalyticsResults = async (req, res) => {
  try {
    const { jobId } = req.params
    const job = await analyticsQueue.getJob(jobId)

    if (!job) {
      return res.status(404).json({
        status: "error",
        message: "Job not found",
      })
    }

    if (job.failedReason) {
      return res.status(400).json({
        status: "error",
        message: "Job failed",
        error: job.failedReason,
      })
    }

    if (!job.returnvalue) {
      return res.status(202).json({
        status: "pending",
        message: "Job is still processing",
      })
    }

    res.status(200).json({
      status: "success",
      data: job.returnvalue,
    })
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    })
  }
}

export const cancelAnalyticsJob = async (req, res) => {
  try {
    const { jobId } = req.params
    const job = await analyticsQueue.getJob(jobId)

    if (!job) {
      return res.status(404).json({
        status: "error",
        message: "Job not found",
      })
    }

    await job.remove()

    res.status(200).json({
      status: "success",
      message: "Analytics job cancelled successfully",
    })
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    })
  }
}
