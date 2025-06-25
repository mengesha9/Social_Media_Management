#!/usr/bin/env node

/**
 * Automatic Task Reminder Service
 *
 * This service runs continuously to monitor HubSpot for due task reminders
 * and automatically sends Slack notifications when tasks become due.
 *
 * Features:
 * - Polls HubSpot every 5 minutes (configurable)
 * - Combines local schedule + HubSpot API data
 * - Duplicate prevention system
 * - Automatic error handling and recovery
 * - Graceful shutdown handling
 * - Health monitoring and logging
 *
 * Usage:
 * tsx src/crm/automatic-task-reminder-service.ts
 * tsx src/crm/automatic-task-reminder-service.ts --interval=1  # Check every 1 minute
 * tsx src/crm/automatic-task-reminder-service.ts --once       # Run once and exit
 */

import dotenv from "dotenv";
import TaskScheduler from "./task-scheduler";
import HubSpotTaskService from "./hubspot/hubspot-task-service";
import TaskNotificationService from "./slack/task-notification-service";

dotenv.config();

class AutomaticTaskReminderService {
  private taskScheduler: TaskScheduler;
  private hubspotTaskService: HubSpotTaskService;
  private notificationService: TaskNotificationService;
  private isShuttingDown = false;
  private startTime: Date;
  private checkInterval: number;
  private runOnce: boolean;

  constructor(checkIntervalMinutes: number = 5, runOnce: boolean = false) {
    this.checkInterval = checkIntervalMinutes;
    this.runOnce = runOnce;
    this.taskScheduler = new TaskScheduler(checkIntervalMinutes);
    this.hubspotTaskService = new HubSpotTaskService();
    this.notificationService = new TaskNotificationService();
    this.startTime = new Date();

    // Setup graceful shutdown
    this.setupGracefulShutdown();
  }

  async start(): Promise<void> {
    console.log("🚀 Starting Automatic Task Reminder Service");
    console.log("=".repeat(60));
    console.log(`📅 Started at: ${this.startTime.toLocaleString()}`);
    console.log(`⏱️  Check interval: ${this.checkInterval} minutes`);
    console.log(`🔄 Run mode: ${this.runOnce ? "Single run" : "Continuous"}`);
    console.log("");

    try {
      // Validate environment
      await this.validateEnvironment();

      // Send startup notification
      await this.sendStartupNotification();

      if (this.runOnce) {
        // Run once and exit
        await this.runSingleCheck();
      } else {
        // Start continuous monitoring
        await this.startContinuousMonitoring();
      }
    } catch (error) {
      console.error("❌ Failed to start service:", error);
      await this.sendErrorNotification("Service startup failed", error);
      process.exit(1);
    }
  }

  private async validateEnvironment(): Promise<void> {
    console.log("🔍 Validating environment...");

    const requiredVars = ["HUBSPOT_ACCESS_TOKEN", "SLACK_CRM_WEBHOOK_URL"];

    const missing = requiredVars.filter((varName) => !process.env[varName]);

    if (missing.length > 0) {
      throw new Error(
        `Missing required environment variables: ${missing.join(", ")}`
      );
    }

    // Test HubSpot connection
    try {
      const testResult = await this.hubspotTaskService.getDueTasksFromHubSpot();
      console.log(
        `✅ HubSpot connection verified (found ${testResult.length} tasks)`
      );
    } catch (error) {
      throw new Error(`HubSpot connection failed: ${error}`);
    }

    // Test Slack connection
    try {
      const slackTest =
        await this.notificationService.sendTaskSystemNotification(
          "🧪 Service Starting",
          "Automatic Task Reminder Service is starting up...",
          "info"
        );
      if (slackTest) {
        console.log("✅ Slack connection verified");
      } else {
        throw new Error("Slack test notification failed");
      }
    } catch (error) {
      throw new Error(`Slack connection failed: ${error}`);
    }

    console.log("✅ Environment validation complete");
    console.log("");
  }

  private async sendStartupNotification(): Promise<void> {
    const message =
      `🚀 **Task Reminder Service Started**\n\n` +
      `📅 **Started:** ${this.startTime.toLocaleString()}\n` +
      `⏱️ **Check Interval:** ${this.checkInterval} minutes\n` +
      `🔄 **Mode:** ${this.runOnce ? "Single run" : "Continuous monitoring"}\n` +
      `🎯 **Purpose:** Monitor HubSpot for due task reminders and send Slack notifications\n\n` +
      `The service will now automatically check for due tasks and send notifications when reminders are triggered.`;

    await this.notificationService.sendTaskSystemNotification(
      "Task Reminder Service",
      message,
      "success"
    );
  }

  private async runSingleCheck(): Promise<void> {
    console.log("🔍 Running single task check...");

    try {
      const result = await this.taskScheduler.checkNow();

      console.log("📊 Single Check Results:");
      console.log(`   Total due tasks: ${result.totalTasks}`);
      console.log(
        `   Successful notifications: ${result.successfulNotifications}`
      );
      console.log(`   Failed notifications: ${result.failedNotifications}`);

      if (result.successfulNotifications > 0) {
        await this.notificationService.sendTaskSystemNotification(
          "Task Check Complete",
          `✅ Sent ${result.successfulNotifications} task reminder(s)`,
          "success"
        );
      }

      console.log("✅ Single check completed");
    } catch (error) {
      console.error("❌ Single check failed:", error);
      await this.sendErrorNotification("Single task check failed", error);
    }
  }

  private async startContinuousMonitoring(): Promise<void> {
    console.log("🔄 Starting continuous monitoring...");

    try {
      await this.taskScheduler.start();

      console.log("✅ Continuous monitoring started");
      console.log("📍 Service is now running automatically");
      console.log("💡 Press Ctrl+C to stop gracefully");
      console.log("");

      // Log status every hour
      this.logStatusPeriodically();

      // Keep the process alive
      await this.keepAlive();
    } catch (error) {
      console.error("❌ Continuous monitoring failed:", error);
      await this.sendErrorNotification("Continuous monitoring failed", error);
    }
  }

  private logStatusPeriodically(): void {
    // Log status every hour
    setInterval(
      () => {
        if (!this.isShuttingDown) {
          const uptime = Date.now() - this.startTime.getTime();
          const hours = Math.floor(uptime / (1000 * 60 * 60));
          const minutes = Math.floor((uptime % (1000 * 60 * 60)) / (1000 * 60));

          console.log(`📊 Service Status: Running for ${hours}h ${minutes}m`);
          console.log(`   Next check in: ${this.checkInterval} minutes`);
          console.log(`   Last status: ${new Date().toLocaleString()}`);
        }
      },
      60 * 60 * 1000
    ); // Every hour
  }

  private async keepAlive(): Promise<void> {
    return new Promise((resolve) => {
      // The process will be kept alive by the task scheduler interval
      // This promise only resolves when shutting down
      const checkShutdown = () => {
        if (this.isShuttingDown) {
          resolve();
        } else {
          setTimeout(checkShutdown, 1000);
        }
      };
      checkShutdown();
    });
  }

  private setupGracefulShutdown(): void {
    const shutdown = async (signal: string) => {
      if (this.isShuttingDown) {
        console.log("🚨 Force shutdown");
        process.exit(1);
      }

      console.log(`\n🛑 Received ${signal}, shutting down gracefully...`);
      this.isShuttingDown = true;

      try {
        // Stop the task scheduler
        await this.taskScheduler.stop();

        // Send shutdown notification
        const uptime = Date.now() - this.startTime.getTime();
        const hours = Math.floor(uptime / (1000 * 60 * 60));
        const minutes = Math.floor((uptime % (1000 * 60 * 60)) / (1000 * 60));

        await this.notificationService.sendTaskSystemNotification(
          "Task Reminder Service Stopped",
          `🛑 Service stopped gracefully\n\n` +
            `⏱️ **Uptime:** ${hours}h ${minutes}m\n` +
            `📅 **Stopped:** ${new Date().toLocaleString()}\n` +
            `🔄 **Reason:** ${signal} signal received`,
          "warning"
        );

        console.log("✅ Graceful shutdown complete");
        process.exit(0);
      } catch (error) {
        console.error("❌ Error during shutdown:", error);
        process.exit(1);
      }
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGUSR2", () => shutdown("SIGUSR2")); // nodemon restart
  }

  private async sendErrorNotification(
    message: string,
    error: any
  ): Promise<void> {
    try {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      await this.notificationService.sendTaskSystemNotification(
        "Task Reminder Service Error",
        `❌ **Error:** ${message}\n\n**Details:** ${errorMessage}`,
        "error"
      );
    } catch (notificationError) {
      console.error("Failed to send error notification:", notificationError);
    }
  }

  // Public method to get service status
  getStatus(): {
    isRunning: boolean;
    startTime: Date;
    uptime: number;
    checkInterval: number;
    schedulerStatus: any;
  } {
    return {
      isRunning: !this.isShuttingDown,
      startTime: this.startTime,
      uptime: Date.now() - this.startTime.getTime(),
      checkInterval: this.checkInterval,
      schedulerStatus: this.taskScheduler.getStatus(),
    };
  }
}

// Parse command line arguments
function parseArgs(): { interval: number; runOnce: boolean } {
  const args = process.argv.slice(2);
  let interval = 5; // Default 5 minutes
  let runOnce = false;

  for (const arg of args) {
    if (arg.startsWith("--interval=")) {
      interval = parseInt(arg.split("=")[1]) || 5;
    } else if (arg === "--once") {
      runOnce = true;
    }
  }

  return { interval, runOnce };
}

// Main function
async function main() {
  const { interval, runOnce } = parseArgs();

  console.log("🤖 Automatic Task Reminder Service");
  console.log("📋 Monitors HubSpot for due task reminders");
  console.log("📧 Sends automatic Slack notifications");
  console.log("");

  const service = new AutomaticTaskReminderService(interval, runOnce);
  await service.start();
}

// Check if this file is being run directly
import { fileURLToPath } from "url";
const __filename = fileURLToPath(import.meta.url);

if (process.argv[1] === __filename) {
  main().catch((error) => {
    console.error("❌ Service failed:", error);
    process.exit(1);
  });
}

export default AutomaticTaskReminderService;
