const config = require("../../../../config");
const TwitterScraper = require("../../services/twitter-scraper");
const JobStatus = require("../../constants/job-status");
const JobResult = require("../../constants/job-result");
const { sleep } = require("../../utils");

const JOB_TIMEOUT = config.queue?.settings?.timeout || 60 * 1000;

async function process(job, done) {
  const startTime = Date.now();
  console.log(
    `[${new Date().toISOString()}] Processing Twitter scraper job:`,
    job.id
  );

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => {
      reject(new Error(`Job timeout after ${JOB_TIMEOUT}ms`));
    }, JOB_TIMEOUT);
  });

  try {
    const { url } = job.data;

    let statusDetail = "";

    const updateProgress = async (status, progress = 0, detail = "") => {
      statusDetail = detail;
      await job.updateProgress({ status, progress, detail });
    };

    await updateProgress(JobStatus.RUNNING, 0, "Starting scraper...");

    const scraper = new TwitterScraper();

    const scrapingResult = await Promise.race([
      scraper.scrape(url, updateProgress),
      timeoutPromise,
    ]);

    await updateProgress(
      JobStatus.COMPLETED,
      100,
      "Scraping completed successfully"
    );

    if (config.queue?.cleanup?.completedTTL) {
      try {
        await job.keepCompletedJobs(config.queue.cleanup.completedTTL);
        console.log(
          `Set TTL of ${config.queue.cleanup.completedTTL}ms for completed job ${job.id}`
        );
      } catch (err) {
        console.warn(`Failed to set TTL for job ${job.id}: ${err.message}`);
      }
    }

    await sleep(config.scraper.throttle.delay);

    return {
      result: JobResult.SUCCESS,
      data: scrapingResult,
      timing: {
        processingTimeMs: Date.now() - startTime,
        startedAt: new Date(startTime).toISOString(),
        completedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    const errorTime = Date.now();
    const duration = errorTime - startTime;

    console.error(
      `[${new Date(errorTime).toISOString()}] Scraper job ${job.id} failed after ${duration}ms:`,
      error
    );

    await job.updateProgress({
      status: JobStatus.FAILED,
      progress: 0,
      detail: `Error: ${error.message}`,
    });

    if (config.queue?.cleanup?.failedTTL) {
      try {
        await job.keepFailedJobs(config.queue.cleanup.failedTTL);
        console.log(
          `Set TTL of ${config.queue.cleanup.failedTTL}ms for failed job ${job.id}`
        );
      } catch (err) {
        console.warn(
          `Failed to set TTL for failed job ${job.id}: ${err.message}`
        );
      }
    }

    throw error;
  }
}

module.exports = process;
