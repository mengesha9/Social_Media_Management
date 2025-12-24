import logger from "@squib/logger"
import { config } from "dotenv"
import fs from "fs"
import { join, resolve } from "path"
import {
  KeywordScrapeDryRunResult,
  LinkedInKeywordScraper,
} from "../src/platforms/linkedin/keyword-scraper"

// Load environment variables (from monorepo root)
config({ path: resolve(process.cwd(), "../../.env") })
config({ path: resolve(process.cwd(), "../.env") })
config({ path: resolve(process.cwd(), ".env") })

// Default search URL (can be customized)
const DEFAULT_SEARCH_URL = "https://www.linkedin.com/search/results/content/?keywords=typescript"
const DEFAULT_MAX_RESULTS = 5

async function main() {
  try {
    logger.info("🧪 Starting LinkedIn keyword scraping dry-run")

    // Validate required environment variables
    const requiredEnvVars = ["APIFY_API_TOKEN"]
    const missingEnvVars = requiredEnvVars.filter((varName) => !process.env[varName])

    if (missingEnvVars.length > 0) {
      throw new Error(`Missing required environment variables: ${missingEnvVars.join(", ")}`)
    }

    // Check for cookies (file or env var)
    // Look for cookies file in sigma-engine directory
    const sigmaEngineDir = resolve(process.cwd(), ".")
    const cookiesFile = resolve(sigmaEngineDir, "linkedin-cookies.json")
    const hasCookiesFile = fs.existsSync(cookiesFile)
    const hasCookiesEnv = !!process.env.LINKEDIN_COOKIES_JSON

    if (!hasCookiesFile && !hasCookiesEnv) {
      throw new Error(
        "Missing LinkedIn cookies. Either create linkedin-cookies.json file in sigma-engine/ or set LINKEDIN_COOKIES_JSON environment variable",
      )
    }

    // Get search URL from command line args or use default
    const searchUrl = process.argv[2] || DEFAULT_SEARCH_URL
    const maxResults = process.argv[3] ? parseInt(process.argv[3], 10) : DEFAULT_MAX_RESULTS

    logger.info("Dry-run configuration", {
      searchUrl,
      maxResults,
      sortByLatest: true,
      hasCookiesFile,
      hasCookiesEnv,
      userAgent: process.env.LINKEDIN_USER_AGENT ? "✓ Set" : "⚠ Missing",
    })

    // Initialize scraper
    const scraper = new LinkedInKeywordScraper()

    // Run scrape with dryRun flag
    logger.info("Starting scrape (dry-run mode)...")
    const result = await scraper.scrapeKeywordSearch({
      searchUrl,
      maxResults,
      sortByLatest: true, // Sort by latest date (newest first)
      accountLabel: "dry-run",
      dryRun: true, // Enable dry-run mode
    })

    // Type assertion to dry-run result format
    const dryRunResult = result as unknown as KeywordScrapeDryRunResult

    // Ensure output directory exists (in sigma-engine/output)
    const outputDir = resolve(sigmaEngineDir, "output")
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true })
    }

    // Write result to JSON file
    const outputPath = join(outputDir, "linkedin-keyword-dry-run.json")
    const outputData = JSON.stringify(dryRunResult, null, 2)

    fs.writeFileSync(outputPath, outputData, "utf-8")

    // Log success message with counts
    logger.info("✅ Dry-run completed successfully", {
      outputFile: outputPath,
      totalPosts: dryRunResult.metadata.totalPosts,
      uniqueAuthors: dryRunResult.authors.length,
      searchUrl: dryRunResult.metadata.searchUrl,
    })

    console.log("\n" + "=".repeat(60))
    console.log("📊 DRY-RUN RESULTS")
    console.log("=".repeat(60))
    console.log(`✅ Output written to: ${outputPath}`)
    console.log(`📝 Total Posts: ${dryRunResult.metadata.totalPosts}`)
    console.log(`👥 Unique Authors: ${dryRunResult.authors.length}`)
    console.log(`🔗 Search URL: ${dryRunResult.metadata.searchUrl}`)
    console.log("=".repeat(60) + "\n")

    process.exit(0)
  } catch (error) {
    logger.error("Dry-run failed", { error })
    console.error("\n❌ Error:", error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}

// Run the script
main()
