import * as dotenv from "dotenv"
import * as fs from "fs"
import * as path from "path"
import logger from "@squib/logger"

// Load .env file
const envPath = path.resolve(process.cwd(), ".env")
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath })
} else {
  logger.error(".env file not found in project root")
  process.exit(1)
}

// List of required environment variables (from .env.example)
const requiredEnvVars = [
  "NODE_ENV",
  "ENCRYPTION_KEY",
  "DATABASE_URL",
  "SUPABASE_SERVICE_ROLE",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_JWT_SECRET",
  "SIGMA_ANTHROPIC_KEY",
  "CHARACTER_GEN_ANTHROPIC_KEY",
  "TOGETHER_API_KEY",
  "OPENAI_API_KEY",
  "SLACK_CRM_WEBHOOK_URL",
  "SLACK_WEBHOOK_URL",
  "LINKEDIN_CLIENT_SECRET",
  // Reddit OAuth (fail fast if missing)
  "REDDIT_CLIENT_ID",
  "REDDIT_CLIENT_SECRET",
  "NEXT_PUBLIC_LINKEDIN_CLIENT_ID",
  "NEXT_PUBLIC_STRIPE_PK",
  "STRIPE_SK",
  "NEXT_PUBLIC_MONTHLY_PRICE_ID",
  "STRIPE_ENDPOINT_SECRET",
  "SIGMA_URL",
  "EXPRESS_API_URL",
  "NEXT_PUBLIC_GO_API_URL",
  "NEXT_PUBLIC_APP_URL",
  "SIGMA_SECRET",
  "EXPRESS_SECRET",
  "SENDGRID_API_KEY",
  "HUBSPOT_ACCESS_TOKEN",
  "FIREFLIES_API_KEY",
  "BRIGHTDATA_CUSTOMER_ID",
  "CAL_WEBHOOK_SECRET",
  "FIREFLIES_WEBHOOK_SECRET",
  "IPAPI_KEY",
  "BRIGHTDATA_BEARER",
  "BRIGHT_DATA_CA",
]

// Check for missing or unset variables
const missingVars: string[] = []
for (const key of requiredEnvVars) {
  if (typeof process.env[key] === "undefined" || process.env[key] === "") {
    missingVars.push(key)
  }
}

if (missingVars.length > 0) {
  logger.error(
    "The following required environment variables are missing or not set in your .env file:\n" +
      missingVars.map((v) => `- ${v}`).join("\n"),
  )
  process.exit(1)
}

logger.info(`All required environment variables are set for ${process.env.NODE_ENV} environment.`)
