#!/usr/bin/env node

/**
 * Start Automatic Task Reminder Service
 *
 * This script starts the automatic task reminder service that continuously
 * monitors HubSpot for due task reminders and sends Slack notifications.
 *
 * This is the production-ready solution for automatic task reminders
 * without requiring HubSpot webhooks.
 *
 * Usage:
 * tsx src/crm/start-automatic-service.ts
 * tsx src/crm/start-automatic-service.ts --interval=1     # Check every 1 minute
 * tsx src/crm/start-automatic-service.ts --test          # Run once for testing
 *
 * For production deployment:
 * npm run start:task-service
 * pm2 start "tsx src/crm/start-automatic-service.ts" --name "task-reminder-service"
 */

import AutomaticTaskReminderService from "./automatic-task-reminder-service";

async function main() {
  console.log("🚀 Starting Automatic Task Reminder Service");
  console.log("⚡ Production-ready HubSpot task monitoring without webhooks");
  console.log("");

  // Parse command line arguments
  const args = process.argv.slice(2);
  let interval = 5; // Default 5 minutes
  let testMode = false;

  for (const arg of args) {
    if (arg.startsWith("--interval=")) {
      interval = parseInt(arg.split("=")[1]) || 5;
    } else if (arg === "--test" || arg === "--once") {
      testMode = true;
    } else if (arg === "--help" || arg === "-h") {
      console.log("🔧 Usage Options:");
      console.log("  tsx src/crm/start-automatic-service.ts");
      console.log(
        "  tsx src/crm/start-automatic-service.ts --interval=1     # Check every 1 minute"
      );
      console.log(
        "  tsx src/crm/start-automatic-service.ts --test          # Run once for testing"
      );
      console.log("");
      console.log("📋 What this service does:");
      console.log("  • Monitors HubSpot for due task reminders");
      console.log("  • Sends automatic Slack notifications when tasks are due");
      console.log("  • Prevents duplicate notifications");
      console.log("  • Runs continuously in the background");
      console.log("  • No HubSpot webhooks required!");
      console.log("");
      console.log("⚙️  Environment variables required:");
      console.log("  • HUBSPOT_ACCESS_TOKEN - Your HubSpot API token");
      console.log("  • SLACK_CRM_WEBHOOK_URL - Your Slack webhook URL");
      console.log("");
      return;
    }
  }

  console.log(`⏱️  Check interval: ${interval} minutes`);
  console.log(
    `🔄 Mode: ${testMode ? "Test run (once)" : "Continuous monitoring"}`
  );
  console.log("");

  // Validate environment first
  if (!process.env.HUBSPOT_ACCESS_TOKEN) {
    console.error("❌ HUBSPOT_ACCESS_TOKEN environment variable is required");
    console.log(
      "💡 Get your token from: HubSpot Settings > Integrations > API Key"
    );
    process.exit(1);
  }

  if (!process.env.SLACK_CRM_WEBHOOK_URL && !process.env.SLACK_WEBHOOK_URL) {
    console.error(
      "❌ SLACK_CRM_WEBHOOK_URL or SLACK_WEBHOOK_URL environment variable is required"
    );
    console.log("💡 Create a webhook in your Slack app settings");
    process.exit(1);
  }

  // Start the service
  const service = new AutomaticTaskReminderService(interval, testMode);
  await service.start();
}

// Handle any uncaught errors
process.on("uncaughtException", (error) => {
  console.error("❌ Uncaught Exception:", error);
  process.exit(1);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("❌ Unhandled Rejection at:", promise, "reason:", reason);
  process.exit(1);
});

main().catch((error) => {
  console.error("❌ Service startup failed:", error);
  process.exit(1);
});
