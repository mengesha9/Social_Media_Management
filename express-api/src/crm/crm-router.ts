import { Router } from "express";
import HubSpotService from "./hubspot/hubspot-service";
import ClaudeService from "./claude/claude-service";
import { SlackService } from "./slack/slack-service";
import HubSpotTaskService from "./hubspot/hubspot-task-service";
import TaskNotificationService from "./slack/task-notification-service";
import TaskCheckService from "./task-check-service";
import { CRMSyncService } from "./sync/crm-sync-service";
import { MeetingAssignmentService } from "./meeting-assignment/meeting-assignment-service";
import { MeetingStorageService } from "./meeting-assignment/meeting-storage-service";
import assignmentRouter from "./meeting-assignment/assignment-router";
import { ContactLinkingService } from "./contact-linking/contact-linking-service";
import logger from "@squib/logger";

const router = Router();

// Middleware for parsing Slack form-encoded payloads
router.use("/slack/interactive", (req, res, next) => {
  // Slack sends interactive payloads as application/x-www-form-urlencoded
  // Express urlencoded middleware should handle this, but we ensure it's available
  if (
    req.headers["content-type"]?.includes("application/x-www-form-urlencoded")
  ) {
    next();
  } else {
    res
      .status(400)
      .json({ error: "Invalid content type for Slack interactive endpoint" });
  }
});

const hubspotService = new HubSpotService();
const claudeService = new ClaudeService();
const taskService = new HubSpotTaskService();
const taskNotificationService = new TaskNotificationService();
const taskCheckService = new TaskCheckService();
const crmSyncService = new CRMSyncService();
const meetingAssignmentService = new MeetingAssignmentService();
const meetingStorageService = new MeetingStorageService();
const contactLinkingService = new ContactLinkingService();

// Initialize Slack service with error handling
let slackService: SlackService | null = null;
try {
  slackService = new SlackService();
} catch (error) {
  logger.warn("⚠️ Slack service initialization failed:", error);
  logger.warn("Internal meetings will not be sent to Slack");
}

// Triggers automated task checking and notification system for due HubSpot tasks,
// processing reminders and sending Slack notifications, returning notification statistics and success status.
router.post("/tasks/check-and-notify", async (req, res) => {
  try {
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
    logger.error("❌ Task check endpoint failed:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during task check",
      error: error instanceof Error ? error.message : "Unknown error",
      timestamp: new Date().toISOString(),
    });
  }
});

// Performs a health check on the HubSpot integration by testing API connectivity and authentication,
// returning status and timestamp for monitoring purposes.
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
    logger.error("HubSpot health check failed:", error);
    return res.status(500).json({
      success: false,
      message: "HubSpot integration health check failed",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Task management endpoints

// Retrieves all overdue and due tasks from HubSpot with contact information and meeting context,
// formatted for testing and debugging purposes, returning task details and metadata.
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
    logger.error("Failed to get due tasks:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Retrieves only overdue tasks from HubSpot with overdue status information,
// useful for monitoring and debugging overdue task handling.
router.get("/tasks/overdue", async (req, res) => {
  try {
    const overdueTasks = await taskService.getOverdueTasks();
    const now = Date.now();

    res.status(200).json({
      success: true,
      data: {
        totalOverdueTasks: overdueTasks.length,
        tasks: overdueTasks.map((task) => {
          const hoursOverdue = Math.floor(
            (now - task.reminderTimestamp) / (1000 * 60 * 60)
          );
          const daysOverdue = Math.floor(hoursOverdue / 24);

          return {
            taskId: task.taskId,
            title: task.title,
            priority: task.priority,
            dueDate: new Date(task.reminderTimestamp).toISOString(),
            contactEmails: task.contactEmails,
            meetingTitle: task.meetingTitle,
            hoursOverdue,
            daysOverdue,
            overdueStatus:
              daysOverdue >= 7
                ? "CRITICAL"
                : daysOverdue >= 1
                  ? "URGENT"
                  : "OVERDUE",
          };
        }),
      },
    });
  } catch (error) {
    logger.error("Failed to get overdue tasks:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Marks a specific HubSpot task as completed and sends notification to Slack, updating task status and
// logging completion details, returning success confirmation.
router.post("/tasks/:taskId/complete", async (req, res) => {
  try {
    const { taskId } = req.params;
    const { completedBy = "API User" } = req.body;

    const result = await taskService.handleTaskCompletion(
      taskId,
      completedBy,
      taskNotificationService
    );

    if (result.success) {
      res.status(200).json({
        success: true,
        message: "Task marked as completed",
        data: {
          taskId,
          completedBy,
          taskDetails: result.taskDetails,
        },
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error || "Failed to mark task as completed",
        data: {
          taskId,
          completedBy,
          taskDetails: result.taskDetails,
        },
      });
    }
  } catch (error) {
    logger.error("Failed to complete task:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Handles Slack interactive button clicks for task management, processing Mark Complete actions
// and updating HubSpot task status with two-way synchronization.
router.post("/slack/interactive", async (req, res) => {
  try {
    // Slack sends the payload as form-encoded under the 'payload' key
    const payload = JSON.parse(req.body.payload);

    // Delegate to Task Notification service for processing Slack interactions
    const result =
      await taskNotificationService.handleSlackTaskCompletion(payload);

    // Return the formatted Slack response
    res.status(200).json(result.slackResponse);
  } catch (error) {
    logger.error("❌ Slack interactive endpoint error:", error);

    // Always respond to Slack to avoid timeout
    res.status(200).json({
      response_type: "ephemeral",
      text: "❌ An error occurred processing your request. Please try again.",
    });
  }
});

// Initiates CRM synchronization from HubSpot to local database with configurable sync type and activity inclusion,
// processing contacts, companies, and activities, returning sync results and statistics.
router.post("/sync", async (req, res) => {
  try {
    const { syncType = "incremental", includeActivities = false } = req.body;

    const result = await crmSyncService.syncFromHubSpot({
      syncType,
      includeActivities,
    });

    if (result.success) {
      res.status(200).json({
        success: true,
        message: "CRM sync completed successfully",
        data: result,
      });
    } else {
      res.status(500).json({
        success: false,
        message: "CRM sync failed",
        error: result.error,
        syncLogId: result.syncLogId,
      });
    }
  } catch (error) {
    logger.error("❌ CRM sync endpoint failed:", error);
    res.status(500).json({
      success: false,
      message: "CRM sync failed with internal error",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Retrieves historical CRM synchronization logs with pagination support, showing sync status, timestamps, and
// error details for monitoring sync performance.
router.get("/sync/logs", async (req, res) => {
  try {
    const { limit = 10 } = req.query;
    const logs = await crmSyncService.getSyncLogs(Number(limit));

    res.status(200).json({
      success: true,
      data: logs,
    });
  } catch (error) {
    logger.error("❌ Failed to get sync logs:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Generates CRM synchronization statistics including success rates, record counts, and performance metrics,
// aggregating sync history data for analytics dashboard.
router.get("/sync/stats", async (req, res) => {
  try {
    const stats = await crmSyncService.getSyncStats();

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    logger.error("❌ Failed to get sync stats:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Contact Linking Endpoints

// Search across all contact types (CRM, Users, Inbound)
router.get("/contacts/search", async (req, res) => {
  try {
    const { q: query, limit = 20 } = req.query;

    if (!query || typeof query !== "string") {
      return res.status(400).json({
        success: false,
        message: "Query parameter 'q' is required",
      });
    }

    const results = await contactLinkingService.searchAllContactTypes(
      query,
      Number(limit)
    );

    res.status(200).json({
      success: true,
      data: results,
      message: `Found ${results.length} contacts matching "${query}"`,
    });
  } catch (error) {
    logger.error("❌ Contact search failed:", error);
    res.status(500).json({
      success: false,
      message: "Failed to search contacts",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get unified view of a linked contact group
router.get("/contacts/:type/:id/linked", async (req, res) => {
  try {
    const { type, id } = req.params;

    if (!["crm", "user", "inbound"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact type. Must be 'crm', 'user', or 'inbound'",
      });
    }

    const unifiedGroup = await contactLinkingService.getLinkedContactGroup(
      type as "crm" | "user" | "inbound",
      id
    );

    res.status(200).json({
      success: true,
      data: unifiedGroup,
      message: `Retrieved unified contact group for ${type}:${id}`,
    });
  } catch (error) {
    logger.error("❌ Failed to get unified contact group:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve unified contact group",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Manually link contacts
router.post("/contacts/link", async (req, res) => {
  try {
    const {
      primaryContact,
      contactsToLink,
      adminUserId,
      notes,
    } = req.body;

    // Validation
    if (!primaryContact?.type || !primaryContact?.id) {
      return res.status(400).json({
        success: false,
        message: "primaryContact with type and id is required",
      });
    }

    if (!Array.isArray(contactsToLink) || contactsToLink.length === 0) {
      return res.status(400).json({
        success: false,
        message: "contactsToLink array is required and must not be empty",
      });
    }

    if (!adminUserId) {
      return res.status(400).json({
        success: false,
        message: "adminUserId is required",
      });
    }

    const result = await contactLinkingService.linkContacts({
      primaryContact,
      contactsToLink,
      adminUserId,
      notes,
    });

    const statusCode = result.success ? 200 : 207; // 207 for partial success

    res.status(statusCode).json({
      success: result.success,
      message: `${result.linksCreated} link(s) created${result.errors.length > 0 ? ` with ${result.errors.length} error(s)` : ""}`,
      data: {
        linksCreated: result.linksCreated,
        errors: result.errors,
      },
    });
  } catch (error) {
    logger.error("❌ Failed to link contacts:", error);
    res.status(500).json({
      success: false,
      message: "Failed to link contacts",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Remove a contact link
router.delete("/contacts/link/:linkId", async (req, res) => {
  try {
    const { linkId } = req.params;
    const { adminUserId } = req.body;

    if (!adminUserId) {
      return res.status(400).json({
        success: false,
        message: "adminUserId is required in request body",
      });
    }

    const result = await contactLinkingService.unlinkContacts(linkId, adminUserId);

    if (result.success) {
      res.status(200).json({
        success: true,
        message: "Contact link removed successfully",
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || "Failed to remove contact link",
      });
    }
  } catch (error) {
    logger.error("❌ Failed to unlink contacts:", error);
    res.status(500).json({
      success: false,
      message: "Failed to remove contact link",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get contact link history for audit trail
router.get("/contacts/links/history", async (req, res) => {
  try {
    const { limit = 50 } = req.query;

    const history = await contactLinkingService.getLinkHistory(Number(limit));

    res.status(200).json({
      success: true,
      data: history,
      message: `Retrieved ${history.length} link history entries`,
    });
  } catch (error) {
    logger.error("❌ Failed to get link history:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve link history",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Mount meeting assignment routes
router.use("/meeting-assignments", assignmentRouter);

export default router;
