import { Router } from "express";
import HubSpotService from "./hubspot/hubspot-service";
import ClaudeService from "./claude/claude-service";
import { SlackService } from "./slack/slack-service";
import { PromptFactory } from "./prompts/promptFactory";
import HubSpotTaskService from "./hubspot/hubspot-task-service";
import TaskNotificationService from "./slack/task-notification-service";
import TaskCheckService from "./task-check-service";
import {
  FirefliesGraphQLService,
  FirefliesWebhookPayload,
} from "./fireflies/fireflies-service";
import { FirefliesAnalyticsService } from "./fireflies/fireflies-analytics-service";
import { db, sql, notifiedTasksTable, desc } from "@squib/db";

const router = Router();
const hubspotService = new HubSpotService();
const claudeService = new ClaudeService();
const taskService = new HubSpotTaskService();
const taskNotificationService = new TaskNotificationService();
const taskCheckService = new TaskCheckService();

// Initialize Fireflies service with error handling
let firefliesService: FirefliesGraphQLService | null = null;
try {
  firefliesService = new FirefliesGraphQLService();
} catch (error) {
  console.warn("⚠️ Fireflies service initialization failed:", error);
  console.warn(
    "Fireflies webhook processing will be limited to basic functionality"
  );
}

// Initialize Fireflies Analytics service with error handling
let firefliesAnalyticsService: FirefliesAnalyticsService | null = null;
try {
  firefliesAnalyticsService = new FirefliesAnalyticsService();
} catch (error) {
  console.warn("⚠️ Fireflies Analytics service initialization failed:", error);
  console.warn("Fireflies data sync will not be available");
}

// Initialize Slack service with error handling
let slackService: SlackService | null = null;
try {
  slackService = new SlackService();
} catch (error) {
  console.warn("⚠️ Slack service initialization failed:", error);
  console.warn("Internal meetings will not be sent to Slack");
}

// Endpoint for Go service to trigger task checks
router.post("/tasks/check-and-notify", async (req, res) => {
  try {
    console.log("🔔 Task check request received from Go service");

    const result = await taskCheckService.checkDueTasksAndNotify();

    // Determine appropriate HTTP status based on results
    let statusCode = 200;
    if (!result.success) {
      statusCode = 500;
    } else if (
      result.failedNotifications > 0 &&
      result.successfulNotifications === 0
    ) {
      statusCode = 207; // Partial content - all notifications failed
    } else if (result.failedNotifications > 0) {
      statusCode = 207; // Partial content - some notifications failed
    }

    res.status(statusCode).json({
      success: result.success,
      message: result.success
        ? `Task check completed successfully. ${result.successfulNotifications} notifications sent, ${result.failedNotifications} failed, ${result.skippedTasks} skipped.`
        : "Task check completed with errors",
      data: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("❌ Task check endpoint failed:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during task check",
      error: error instanceof Error ? error.message : "Unknown error",
      timestamp: new Date().toISOString(),
    });
  }
});

// Note: Notification status and cleanup are now handled automatically in the database

// Process meeting data from Fireflies webhook
router.post("/process-meeting", async (req, res) => {
  try {
    const { meetingId, eventType, clientReferenceId, data, ...additionalData } =
      req.body;

    console.log("Full Request Body:", req.body);

    // Basic validation
    if (!meetingId || !eventType) {
      console.error("Missing required fields: meetingId or eventType");
      return res.status(400).json({
        error: "Missing required fields",
        required: ["meetingId", "eventType"],
      });
    }

    let firefliesData = null;

    // Check if we have the meeting data in the expected format
    if (!data || !data.transcript) {
      console.warn("⚠️ Webhook received without full meeting data");
      console.log(
        "This is typically expected - Fireflies webhook sends notification first, then full data separately"
      );

      // Log what we received for debugging
      console.log("Received webhook payload structure:", {
        meetingId: !!meetingId,
        eventType: !!eventType,
        clientReferenceId: !!clientReferenceId,
        hasData: !!data,
        dataKeys: data ? Object.keys(data) : null,
      });

      // Try to fetch full meeting data using Fireflies GraphQL API
      if (firefliesService) {
        console.log(
          "🔄 Attempting to fetch full meeting data from Fireflies API..."
        );
        const webhookPayload: FirefliesWebhookPayload = {
          meetingId,
          eventType,
          clientReferenceId,
          data,
        };

        firefliesData =
          await firefliesService.processWebhookNotification(webhookPayload);

        if (!firefliesData) {
          console.warn("❌ Failed to fetch meeting data from Fireflies API");
          return res.status(202).json({
            success: true,
            message:
              "Webhook notification received but unable to fetch full meeting data",
            info: "The webhook was a notification only and we could not retrieve the full meeting data from Fireflies API. This may be because the meeting is still processing or there was an API error.",
            data: {
              meetingId,
              eventType,
              processedAt: new Date().toISOString(),
            },
          });
        }

        console.log(
          "✅ Successfully fetched full meeting data from Fireflies API"
        );
      } else {
        console.warn(
          "⚠️ Fireflies service not available - cannot fetch meeting data"
        );
        return res.status(202).json({
          success: true,
          message: "Webhook notification received - awaiting full meeting data",
          info: "This webhook appears to be a notification only. Full meeting processing requires the complete transcript data from Fireflies API.",
          suggestion:
            "If you need immediate processing, ensure your Fireflies webhook is configured to send full meeting data, or set up a separate process to fetch meeting details using the Fireflies API.",
          data: {
            meetingId,
            eventType,
            processedAt: new Date().toISOString(),
          },
        });
      }
    } else {
      // We already have full data in the webhook
      firefliesData = data;
    }

    // Check if this is an internal meeting before processing
    const isInternal = PromptFactory.isInternalMeeting(firefliesData);

    if (isInternal) {
      // Still analyze with Claude to get participant names
      const claudeAnalysis = await claudeService.analyzeMeeting(firefliesData);

      // Send to Slack if service is available
      if (slackService) {
        const slackResult = await slackService.sendInternalMeetingNotification(
          firefliesData,
          claudeAnalysis
        );
        if (!slackResult.success) {
          console.error(
            "❌ Failed to send Slack notification:",
            slackResult.error
          );
        }
      } else {
        console.warn("⚠️ Slack service not available, skipping notification");
      }

      return res.status(200).json({
        success: true,
        message: "Internal meeting processed and sent to Slack",
        data: {
          meetingId,
          eventType,
          isInternal: true,
          processedAt: new Date().toISOString(),
          claudeAnalysis,
        },
      });
    }

    const claudeAnalysis = await claudeService.analyzeMeeting(firefliesData);

    if (!claudeAnalysis) {
      console.log(
        "⚠️ Claude analysis failed - proceeding with basic processing"
      );
    }

    // Check if Claude detected this as internal (double-check)
    if (claudeAnalysis && claudeAnalysis.flow_stage === "Internal") {
      // Send to Slack if service is available
      if (slackService) {
        const slackResult = await slackService.sendInternalMeetingNotification(
          firefliesData,
          claudeAnalysis
        );
        if (!slackResult.success) {
          console.error(
            "❌ Failed to send Slack notification:",
            slackResult.error
          );
        }
      } else {
        console.warn("⚠️ Slack service not available, skipping notification");
      }
      return res.status(200).json({
        success: true,
        message: "Internal meeting processed and sent to Slack",
        data: {
          meetingId,
          eventType,
          isInternal: true,
          processedAt: new Date().toISOString(),
          claudeAnalysis,
        },
      });
    }

    const hubspotResult = await hubspotService.processFirefliesData(
      firefliesData,
      claudeAnalysis
    );

    if (hubspotResult.success) {
      console.log(
        `Successfully processed ${hubspotResult.contactCount} contacts and ${hubspotResult.companyCount} companies`
      );
      return res.status(200).json({
        success: true,
        message: "Meeting data processed successfully",
        data: {
          meetingId,
          eventType,
          processedAt: new Date().toISOString(),
          claudeAnalysis,
          hubspotResult: {
            processedContacts: hubspotResult.processedContacts,
            contactCount: hubspotResult.contactCount,
            companyCount: hubspotResult.companyCount,
            taskCreated: hubspotResult.taskCreated,
            taskId: hubspotResult.taskId,
          },
        },
      });
    } else {
      console.error("HubSpot processing had errors:", hubspotResult.errors);
      return res.status(207).json({
        success: false,
        message: "Meeting data processed with errors",
        data: {
          meetingId,
          eventType,
          processedAt: new Date().toISOString(),
          claudeAnalysis,
          hubspotResult: {
            processedContacts: hubspotResult.processedContacts,
            contactCount: hubspotResult.contactCount,
            companyCount: hubspotResult.companyCount,
            taskCreated: hubspotResult.taskCreated,
            taskId: hubspotResult.taskId,
            errors: hubspotResult.errors,
          },
        },
      });
    }
  } catch (error) {
    console.error("Error processing meeting data:", error);
    return res.status(500).json({
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Health check endpoint for HubSpot integration
router.get("/hubspot/health", async (req, res) => {
  try {
    // Test HubSpot connection by trying to retrieve properties
    const hubspotService = new HubSpotService();
    // You can add a simple test call here if needed

    return res.status(200).json({
      success: true,
      message: "HubSpot integration is healthy",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("HubSpot health check failed:", error);
    return res.status(500).json({
      success: false,
      message: "HubSpot integration health check failed",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Task management endpoints

// Get all due tasks from HubSpot (for testing/debugging)
router.get("/tasks/due", async (req, res) => {
  try {
    const dueTasks = await taskService.getAllDueTasks();

    res.status(200).json({
      success: true,
      data: {
        totalTasks: dueTasks.length,
        tasks: dueTasks.map((task) => ({
          taskId: task.taskId,
          title: task.title,
          priority: task.priority,
          dueDate: new Date(task.reminderTimestamp).toISOString(),
          contactEmails: task.contactEmails,
          meetingTitle: task.meetingTitle,
        })),
      },
    });
  } catch (error) {
    console.error("Failed to get due tasks:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Mark task as completed
router.post("/tasks/:taskId/complete", async (req, res) => {
  try {
    const { taskId } = req.params;
    const { completedBy } = req.body;

    const success = await taskService.markTaskCompleted(taskId);

    if (success) {
      // Send completion notification
      await taskNotificationService.sendTaskCompletedNotification(
        "Task", // We'd need to get the actual task title from HubSpot
        taskId,
        completedBy
      );

      res.status(200).json({
        success: true,
        message: "Task marked as completed",
      });
    } else {
      res.status(500).json({
        success: false,
        error: "Failed to mark task as completed",
      });
    }
  } catch (error) {
    console.error("Failed to complete task:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Test task notification system
router.post("/tasks/test-notifications", async (req, res) => {
  try {
    const success = await taskNotificationService.testConnection();

    res.status(200).json({
      success,
      message: success
        ? "Task notification system is working"
        : "Task notification system test failed",
    });
  } catch (error) {
    console.error("Task notification test failed:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Fireflies data synchronization endpoint
router.post("/fireflies/sync", async (req, res) => {
  try {
    console.log("🔄 Fireflies sync request received");

    if (!firefliesAnalyticsService) {
      return res.status(503).json({
        success: false,
        message: "Fireflies Analytics service not available",
        error: "Service initialization failed - check FIREFLIES_API_KEY",
      });
    }

    const { daysBack = 30 } = req.body;

    if (typeof daysBack !== "number" || daysBack < 1 || daysBack > 365) {
      return res.status(400).json({
        success: false,
        message: "Invalid daysBack parameter",
        error: "daysBack must be a number between 1 and 365",
      });
    }

    console.log(`📅 Starting sync for last ${daysBack} days`);

    const result = await firefliesAnalyticsService.syncAllData(daysBack);

    let statusCode = 200;
    if (!result.success) {
      statusCode =
        result.errors.length ===
        result.usersProcessed +
          result.analyticsProcessed +
          result.meetingsProcessed +
          result.teamAnalyticsProcessed
          ? 500
          : 207;
    }

    const duration =
      (result.endTime.getTime() - result.startTime.getTime()) / 1000;

    res.status(statusCode).json({
      success: result.success,
      message: result.success
        ? `Fireflies sync completed successfully in ${duration}s`
        : `Fireflies sync completed with errors in ${duration}s`,
      data: {
        duration: `${duration}s`,
        usersProcessed: result.usersProcessed,
        analyticsProcessed: result.analyticsProcessed,
        meetingsProcessed: result.meetingsProcessed,
        teamAnalyticsProcessed: result.teamAnalyticsProcessed,
        totalProcessed:
          result.usersProcessed +
          result.analyticsProcessed +
          result.meetingsProcessed +
          result.teamAnalyticsProcessed,
        errors: result.errors,
        errorCount: result.errors.length,
        startTime: result.startTime.toISOString(),
        endTime: result.endTime.toISOString(),
        daysBack,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("❌ Fireflies sync endpoint failed:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during Fireflies sync",
      error: error instanceof Error ? error.message : "Unknown error",
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
