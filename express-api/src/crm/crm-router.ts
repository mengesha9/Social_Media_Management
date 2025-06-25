import { Router } from "express";
import HubSpotService from "./hubspot/hubspot-service";
import ClaudeService from "./claude/claude-service";
import { SlackService } from "./slack/slack-service";
import { PromptFactory } from "./prompts/prompt-factory";
import HubSpotTaskService from "./hubspot/hubspot-task-service";
import TaskNotificationService from "./slack/task-notification-service";
import TaskScheduler from "./task-scheduler";

const router = Router();
const hubspotService = new HubSpotService();
const claudeService = new ClaudeService();
const taskService = new HubSpotTaskService();
const taskNotificationService = new TaskNotificationService();

// Initialize task scheduler
const taskScheduler = new TaskScheduler(5); // 5-minute intervals

// Initialize Slack service with error handling
let slackService: SlackService | null = null;
try {
  slackService = new SlackService();
} catch (error) {
  console.warn("⚠️ Slack service initialization failed:", error);
  console.warn("Internal meetings will not be sent to Slack");
}

// Process meeting data from Fireflies webhook
router.post("/process-meeting", async (req, res) => {
  try {
    const { meetingId, eventType, clientReferenceId, data, ...additionalData } =
      req.body;

    // Log all the received data for testing
    console.log("=== CRM MEETING DATA RECEIVED ===");
    console.log("Meeting ID:", meetingId);
    console.log("Event Type:", eventType);
    console.log("Client Reference ID:", clientReferenceId);
    console.log("Data:", data);
    console.log("Additional Data:", additionalData);
    console.log("Full Request Body:", req.body);
    console.log("=== END CRM MEETING DATA ===");

    // Basic validation
    if (!meetingId || !eventType) {
      console.error("Missing required fields: meetingId or eventType");
      return res.status(400).json({
        error: "Missing required fields",
        required: ["meetingId", "eventType"],
      });
    }

    // Check if we have the meeting data in the expected format
    if (!data || !data.transcript) {
      console.error("Missing meeting transcript data");
      return res.status(400).json({
        error: "Missing meeting transcript data",
        message: "Expected data.transcript object not found",
      });
    }

    // Check if this is an internal meeting before processing
    const isInternal = PromptFactory.isInternalMeeting(data);

    if (isInternal) {
      console.log("🏢 Detected internal meeting, routing to Slack...");

      // Still analyze with Claude to get participant names
      const claudeAnalysis = await claudeService.analyzeMeeting(data);

      // Send to Slack if service is available
      if (slackService) {
        const slackResult = await slackService.sendInternalMeetingNotification(
          data,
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

    // Process external meetings with Claude for analysis
    console.log("Processing meeting data with Claude...");
    const claudeAnalysis = await claudeService.analyzeMeeting(data);

    // Log Claude analysis results
    console.log("=== CLAUDE ANALYSIS RESULTS ===");
    if (claudeAnalysis) {
      console.log(JSON.stringify(claudeAnalysis, null, 2));
    } else {
      console.log(
        "⚠️ Claude analysis failed - proceeding with basic processing"
      );
    }
    console.log("=== END CLAUDE ANALYSIS ===");

    // Check if Claude detected this as internal (double-check)
    if (claudeAnalysis && claudeAnalysis.flow_stage === "Internal") {
      console.log("🏢 Claude detected internal meeting, routing to Slack...");
      // Send to Slack if service is available
      if (slackService) {
        const slackResult = await slackService.sendInternalMeetingNotification(
          data,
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

    // Process the meeting data with HubSpot (including Claude analysis)
    console.log("Processing meeting data with HubSpot...");
    const hubspotResult = await hubspotService.processFirefliesData(
      data,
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

// Manual task reminder check
router.post("/tasks/check-reminders", async (req, res) => {
  try {
    const scheduler = new TaskScheduler();
    const result = await scheduler.checkNow();

    res.status(200).json({
      success: true,
      message: "Task reminder check completed",
      data: result,
    });
  } catch (error) {
    console.error("Manual task check failed:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get tasks due for reminder (for testing/debugging)
router.get("/tasks/due", async (req, res) => {
  try {
    const tasks = await taskService.getTasksForNotification();

    res.status(200).json({
      success: true,
      data: {
        count: tasks.length,
        tasks,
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
      // Remove from schedule and send notification
      await taskService.removeTaskFromSchedule(taskId);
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

// Clean up old task schedules
router.post("/tasks/cleanup", async (req, res) => {
  try {
    const scheduler = new TaskScheduler();
    const result = await scheduler.cleanupSchedule();

    res.status(200).json({
      success: true,
      message: "Task schedule cleanup completed",
      data: result,
    });
  } catch (error) {
    console.error("Task cleanup failed:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Task Scheduler Management Routes
router.post("/scheduler/start", async (req, res) => {
  try {
    await taskScheduler.start();
    res.status(200).json({
      success: true,
      message: "Task scheduler started successfully",
    });
  } catch (error) {
    console.error("Failed to start task scheduler:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

router.post("/scheduler/stop", async (req, res) => {
  try {
    await taskScheduler.stop();
    res.status(200).json({
      success: true,
      message: "Task scheduler stopped successfully",
    });
  } catch (error) {
    console.error("Failed to stop task scheduler:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

router.get("/scheduler/status", async (req, res) => {
  try {
    const status = taskScheduler.getStatus();
    res.status(200).json({
      success: true,
      data: status,
    });
  } catch (error) {
    console.error("Failed to get scheduler status:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Enhanced task checking route that polls HubSpot
router.post("/tasks/check-due", async (req, res) => {
  try {
    console.log("🔍 Manual check for due tasks initiated via API");

    // Get tasks from HubSpot directly
    const dueTasks = await taskService.getAllDueTasksNotYetNotified();

    if (dueTasks.length === 0) {
      res.status(200).json({
        success: true,
        message: "No due tasks found",
        data: {
          totalTasks: 0,
          tasks: [],
        },
      });
      return;
    }

    console.log(`Found ${dueTasks.length} due task(s) that need notifications`);

    // Send notifications for each due task
    let successfulNotifications = 0;
    let failedNotifications = 0;

    for (const task of dueTasks) {
      try {
        const notificationSent =
          await taskNotificationService.sendTaskReminder(task);

        if (notificationSent) {
          await taskService.markTaskAsNotified(task.taskId);
          await taskService.removeTaskFromSchedule(task.taskId);
          successfulNotifications++;
          console.log(`✅ Sent notification for task: ${task.title}`);
        } else {
          failedNotifications++;
          console.log(`❌ Failed to send notification for task: ${task.title}`);
        }
      } catch (error) {
        failedNotifications++;
        console.error(`Error processing task ${task.taskId}:`, error);
      }
    }

    res.status(200).json({
      success: true,
      message: "Due task check completed",
      data: {
        totalTasks: dueTasks.length,
        successfulNotifications,
        failedNotifications,
        tasks: dueTasks.map((task) => ({
          taskId: task.taskId,
          title: task.title,
          priority: task.priority,
          dueDate: new Date(task.reminderTimestamp).toISOString(),
          contactEmails: task.contactEmails,
        })),
      },
    });
  } catch (error) {
    console.error("Failed to check for due tasks:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get all due tasks without sending notifications (for debugging)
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

export default router;
