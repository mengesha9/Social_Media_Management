import { scraperQueue } from "../queues/index.js";
import { AgentLogger } from "../../agents/utils/logger.js";
import { v4 as uuidv4 } from "uuid";

const logger = new AgentLogger("ScraperController");

export const submitScrapingJob = async (req, res) => {
  try {
    logger.info(`Received scraping request: ${JSON.stringify(req.body)}`);
    const { username, websites = [] } = req.body;

    // Check if at least one of username or websites is provided
    if (!username && (!websites || websites.length === 0)) {
      logger.warn("Request missing both username and websites");
      return res.status(400).json({
        status: "error",
        message: "At least one of username or websites is required",
      });
    }

    // Validate websites array if provided
    if (websites && !Array.isArray(websites)) {
      logger.warn("Invalid websites format - expected array");
      return res.status(400).json({
        status: "error",
        message: "Websites must be an array of URLs",
      });
    }

    // Generate UUID for job
    const jobId = uuidv4();

    // Add job to queue with custom ID in the job options
    logger.info(
      `Adding job to queue ${username ? `for ${username}` : ""} with ${
        websites.length
      } websites`
    );
    const job = await scraperQueue.add(
      "scrape", // Job type
      { username, websites }, // Job data
      { jobId } // Job options with custom ID
    );

    logger.success(`Job ${jobId} added successfully`);
    res.status(200).json({
      status: "success",
      jobId: jobId,
      message: "Scraping job submitted successfully",
    });
  } catch (error) {
    logger.error("Failed to submit scraping job", error);
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

export const getJobStatus = async (req, res) => {
  try {
    const { jobId } = req.params;

    const job = await scraperQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({
        status: "error",
        message: "Job not found",
      });
    }

    const state = await job.getState();
    const progress = job._progress;
    const result = job.returnvalue;
    const failedReason = job.failedReason;

    res.status(200).json({
      status: "success",
      data: {
        jobId: job.id,
        state,
        progress,
        result,
        failedReason,
      },
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

export const getJobResults = async (req, res) => {
  try {
    const { jobId } = req.params;

    const job = await scraperQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({
        status: "error",
        message: "Job not found",
      });
    }

    if (job.failedReason) {
      return res.status(400).json({
        status: "error",
        message: "Job failed",
        error: job.failedReason,
      });
    }

    if (!job.returnvalue) {
      return res.status(202).json({
        status: "pending",
        message: "Job is still processing",
      });
    }

    res.status(200).json({
      status: "success",
      data: job.returnvalue,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

export const cancelJob = async (req, res) => {
  try {
    const { jobId } = req.params;

    const job = await scraperQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({
        status: "error",
        message: "Job not found",
      });
    }

    await job.remove();

    res.status(200).json({
      status: "success",
      message: "Job cancelled successfully",
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};
