import express from "express";

import { scraperQueue } from "../queues/index.js";
import { v4 as uuidv4 } from "uuid";

const router = express.Router();

router.post("/scrape", async (req, res) => {
  try {
    const { username, websites = [] } = req.body;

    if (!username && (!websites || websites.length === 0)) {
      return res.status(400).json({
        status: "error",
        message: "Either username or websites must be provided",
      });
    }

    const jobUuid = uuidv4();

    const job = await scraperQueue.add("scrape", {
      username,
      websites,
      userId: req.headers["x-user-id"] || req.ip,
      submittedAt: Date.now(),
      jobUuid,
    });

    return res.status(200).json({
      status: "success",
      data: {
        jobId: jobUuid,
        state: "queued",
        progress: 0,
        result: null,
        failedReason: "",
      },
    });
  } catch (error) {
    console.error("Error adding scraping job to queue:", error);
    return res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

router.get("/job/:id", async (req, res) => {
  try {
    const { id } = req.params;

    let job = await scraperQueue.getJob(id);

    if (!job && id.includes("-")) {
      const jobs = await scraperQueue.getJobs(
        ["active", "waiting", "completed", "failed"],
        0,
        100
      );

      job = jobs.find((j) => j && j.data && j.data.jobUuid === id);
    }

    if (!job) {
      return res.status(404).json({
        status: "error",
        message: "Job not found",
      });
    }

    const state = await job.getState();
    const progress = job._progress || 0;
    const result = job.returnvalue;
    const failReason = job.failedReason;

    console.log(`Job ${id} state: ${state}, progress: ${progress}%`);

    if (state === "completed") {
      return res.status(200).json({
        status: "success",
        jobId: job.data?.jobUuid || id,
        data: {
          jobId: job.data?.jobUuid || id,
          state: state,
          progress: 100,
          result: result,
          failedReason: "",
        },
      });
    } else if (state === "failed") {
      return res.status(200).json({
        status: "error",
        jobId: job.data?.jobUuid || id,
        message: failReason,
        data: {
          jobId: job.data?.jobUuid || id,
          state: state,
          progress: progress,
          result: null,
          failedReason: failReason,
        },
      });
    } else {
      // Job is still in progress
      return res.status(200).json({
        status: "pending",
        jobId: job.data?.jobUuid || id,
        data: {
          jobId: job.data?.jobUuid || id,
          state: state,
          progress: progress,
          result: null,
          failedReason: "",
        },
      });
    }
  } catch (error) {
    console.error("Error getting job status:", error);
    return res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

router.get("/scrape/:id", (req, res) => {
  const { id } = req.params;
  res.redirect(`/api/job/${id}`);
});

router.get("/stats", async (req, res) => {
  try {
    const isAdmin = req.headers["x-admin-token"] === process.env.ADMIN_TOKEN;

    if (!isAdmin) {
      return res.status(403).json({
        status: "error",
        message: "Not authorized to access queue statistics",
      });
    }

    const waitingCount = await scraperQueue.getWaitingCount();
    const activeCount = await scraperQueue.getActiveCount();
    const completedCount = await scraperQueue.getCompletedCount();
    const failedCount = await scraperQueue.getFailedCount();
    const delayedCount = await scraperQueue.getDelayedCount();

    const activeJobs = await scraperQueue.getActive(0, 5);
    const waitingJobs = await scraperQueue.getWaiting(0, 5);
    const failedJobs = await scraperQueue.getFailed(0, 5);

    const formatJob = (job) => ({
      id: job.id,
      username: job.data?.username || "unknown",
      state: job.state,
      progress: job._progress,
      createdAt: new Date(job.timestamp).toISOString(),
      processedAt: job.processedOn
        ? new Date(job.processedOn).toISOString()
        : null,
      finishedAt: job.finishedOn
        ? new Date(job.finishedOn).toISOString()
        : null,
    });

    return res.status(200).json({
      status: "success",
      data: {
        counts: {
          waiting: waitingCount,
          active: activeCount,
          completed: completedCount,
          failed: failedCount,
          delayed: delayedCount,
          total:
            waitingCount +
            activeCount +
            completedCount +
            failedCount +
            delayedCount,
        },
        recentJobs: {
          active: activeJobs.filter((job) => job && job.data).map(formatJob),
          waiting: waitingJobs.filter((job) => job && job.data).map(formatJob),
          failed: failedJobs.filter((job) => job && job.data).map(formatJob),
        },
      },
    });
  } catch (error) {
    console.error("Error getting queue stats:", error);
    return res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

export default router;
