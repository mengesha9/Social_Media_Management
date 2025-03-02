import express from "express";
import {
  submitScrapingJob,
  getJobStatus,
  getJobResults,
  cancelJob,
} from "../controllers/scraper.js";

const router = express.Router();

// Scraping endpoints
router.post("/scrape", submitScrapingJob);
router.get("/scrape/:jobId", getJobStatus);
router.get("/scrape/:jobId/results", getJobResults);
router.delete("/scrape/:jobId", cancelJob);

export default router;
