import { ClaudeTaskRecommendation, FirefliesData } from "../prompts/basePrompt";
import { db, notifiedTasksTable, eq, sql, lt } from "@squib/db";
import logger from "@squib/logger";

interface HubSpotTask {
  properties: {
    hs_task_subject: string;
    hs_task_body?: string;
    hs_task_type: string;
    hs_task_priority: string;
    hs_task_status: string;
    hs_timestamp: string;
    hubspot_owner_id?: string;
    hs_task_reminders?: string;
  };
  associations?: Array<{
    to: {
      id: string;
    };
    types: Array<{
      associationCategory: string;
      associationTypeId: number;
    }>;
  }>;
}

interface HubSpotTaskResponse {
  id: string;
  properties: {
    [key: string]: any;
  };
  createdAt: string;
  updatedAt: string;
}

interface TaskScheduleData {
  taskId: string;
  title: string;
  notes: string;
  reminderTimestamp: number;
  contactEmails: string[];
  meetingTitle: string;
  priority: string;
}

class HubSpotTaskService {
  private baseUrl = "https://api.hubapi.com";
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.HUBSPOT_ACCESS_TOKEN || "";
    if (!this.apiKey) {
      logger.warn("HUBSPOT_ACCESS_TOKEN not found in environment variables");
    }
  }

  // Makes authenticated HTTP requests to HubSpot API with error handling and optional 404 suppression,
  // returning parsed JSON response data.
  private async makeRequest(
    endpoint: string,
    method: string = "GET",
    data?: any,
    suppressNotFoundErrors: boolean = false
  ) {
    const url = `${this.baseUrl}${endpoint}`;

    const options: RequestInit = {
      method,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
    };

    if (data && (method === "POST" || method === "PATCH" || method === "PUT")) {
      options.body = JSON.stringify(data);
    }

    try {
      const response = await fetch(url, options);

      if (!response.ok) {
        const errorText = await response.text();

        // Handle 404s more gracefully when expected
        if (response.status === 404 && suppressNotFoundErrors) {
          throw new Error(`NOT_FOUND`);
        }

        logger.error(
          `HubSpot API Error: ${response.status} ${response.statusText}`,
          errorText
        );
        throw new Error(
          `HubSpot API Error: ${response.status} ${response.statusText}`
        );
      }

      const result = await response.json();
      return result;
    } catch (error) {
      // Don't log NOT_FOUND errors as they're expected
      if (error instanceof Error && error.message === "NOT_FOUND") {
        throw error;
      }
      logger.error("HubSpot API request failed:", error);
      throw error;
    }
  }

  // Maps local priority strings to HubSpot priority format,
  // converting task priority levels for API compatibility.
  private mapPriorityToHubSpot(priority: string): string {
    const priorityMapping: { [key: string]: string } = {
      low: "LOW",
      medium: "MEDIUM",
      high: "HIGH",
    };
    return priorityMapping[priority] || "MEDIUM";
  }

  // Maps task type strings to HubSpot task type format,
  // converting Claude task recommendations to HubSpot-compatible task types.
  private mapTaskTypeToHubSpot(taskType: string): string {
    const typeMapping: { [key: string]: string } = {
      follow_up: "EMAIL",
      demo_prep: "TODO",
      proposal: "EMAIL",
      check_in: "CALL",
      contract_review: "TODO",
      custom: "TODO",
    };
    return typeMapping[taskType] || "TODO";
  }

  // Calculates future timestamp for task reminders based on days offset,
  // returning millisecond timestamp for reminder scheduling.
  private calculateReminderTimestamp(daysUntilReminder: number): number {
    const now = new Date();
    const reminderDate = new Date(
      now.getTime() + daysUntilReminder * 24 * 60 * 60 * 1000
    );
    return reminderDate.getTime();
  }

  // Creates new tasks in HubSpot with Claude recommendations and contact associations,
  // formatting task data and returning task ID with reminder timestamp.
  async createTask(
    taskRecommendation: ClaudeTaskRecommendation,
    contactIds: string[],
    firefliesData: FirefliesData
  ): Promise<{ taskId: string; reminderTimestamp: number } | null> {
    try {
      const reminderTimestamp = this.calculateReminderTimestamp(
        taskRecommendation.days_until_reminder
      );

      const taskData: HubSpotTask = {
        properties: {
          hs_task_subject: taskRecommendation.title,
          hs_task_body: this.formatTaskBody(taskRecommendation, firefliesData),
          hs_task_type: this.mapTaskTypeToHubSpot(taskRecommendation.task_type),
          hs_task_priority: this.mapPriorityToHubSpot(
            taskRecommendation.priority
          ),
          hs_task_status: "NOT_STARTED",
          hs_timestamp: reminderTimestamp.toString(),
        },
      };

      // Add associations to contacts
      if (contactIds.length > 0) {
        taskData.associations = contactIds.map((contactId) => ({
          to: { id: contactId },
          types: [
            {
              associationCategory: "HUBSPOT_DEFINED",
              associationTypeId: 204, // Task to Contact association
            },
          ],
        }));
      }

      const response: HubSpotTaskResponse = await this.makeRequest(
        "/crm/v3/objects/tasks",
        "POST",
        taskData
      );

      return {
        taskId: response.id,
        reminderTimestamp,
      };
    } catch (error) {
      logger.error("Failed to create HubSpot task:", error);
      return null;
    }
  }

  // Formats task body content with Claude recommendations and meeting metadata, creating structured task descriptions for HubSpot records.
  private formatTaskBody(
    taskRecommendation: ClaudeTaskRecommendation,
    firefliesData: FirefliesData
  ): string {
    const meetingDate = new Date(
      firefliesData.transcript.date
    ).toLocaleDateString();
    const duration = Math.round(firefliesData.transcript.duration / 60); // Convert to minutes

    return `
${taskRecommendation.notes}

---
Meeting Context:
• Meeting: ${firefliesData.transcript.title}
• Date: ${meetingDate}
• Duration: ${duration} minutes
• Participants: ${firefliesData.transcript.participants.join(", ")}
• Transcript: ${firefliesData.transcript.transcript_url}

Task Details:
• Type: ${taskRecommendation.task_type}
• Priority: ${taskRecommendation.priority}
    `.trim();
  }

  // Retrieves tasks from HubSpot within a specific reminder timestamp range,
  // filtering by scheduled reminder times and returning task data.
  async getTasksByReminder(
    startTimestamp: number,
    endTimestamp: number
  ): Promise<HubSpotTaskResponse[]> {
    try {
      const searchData = {
        filterGroups: [
          {
            filters: [
              {
                propertyName: "hs_timestamp",
                operator: "BETWEEN",
                value: startTimestamp,
                highValue: endTimestamp,
              },
              {
                propertyName: "hs_task_status",
                operator: "NEQ",
                value: "COMPLETED",
              },
            ],
          },
        ],
        properties: [
          "hs_task_subject",
          "hs_task_body",
          "hs_task_type",
          "hs_task_priority",
          "hs_task_status",
          "hs_timestamp",
        ],
      };

      const response = await this.makeRequest(
        "/crm/v3/objects/tasks/search",
        "POST",
        searchData
      );

      return response.results || [];
    } catch (error) {
      logger.error("Failed to get tasks by reminder:", error);
      return [];
    }
  }

  // Fetches contact IDs associated with a specific task from HubSpot, returning array of linked contact identifiers.
  async getTaskContacts(taskId: string): Promise<string[]> {
    try {
      const response = await this.makeRequest(
        `/crm/v3/objects/tasks/${taskId}/associations/contacts`
      );

      return response.results?.map((assoc: any) => assoc.id) || [];
    } catch (error) {
      logger.error(`Failed to get contacts for task ${taskId}:`, error);
      return [];
    }
  }

  // Marks HubSpot tasks as completed by updating their status property, returning success status of the update operation.
  async markTaskCompleted(taskId: string): Promise<boolean> {
    try {
      await this.makeRequest(`/crm/v3/objects/tasks/${taskId}`, "PATCH", {
        properties: {
          hs_task_status: "COMPLETED",
        },
      });

      return true;
    } catch (error) {
      logger.error(`❌ Failed to mark task ${taskId} as completed:`, error);
      return false;
    }
  }

  // Fetches detailed task information from HubSpot including title, status, and associated contacts,
  // useful for displaying rich completion notifications and debugging.
  async getTaskDetails(taskId: string): Promise<{
    title: string;
    status: string;
    priority: string;
    contactEmails: string[];
  } | null> {
    try {
      logger.info(`🔍 Fetching details for task ${taskId}...`);

      // Get task details
      const task = await this.makeRequest(
        `/crm/v3/objects/tasks/${taskId}?properties=hs_task_subject,hs_task_status,hs_task_priority`
      );

      // Get associated contacts
      const contactIds = await this.getTaskContacts(taskId);
      const contactEmails: string[] = [];

      for (const contactId of contactIds) {
        try {
          const contactResponse = await this.makeRequest(
            `/crm/v3/objects/contacts/${contactId}`,
            "GET",
            undefined,
            true // Suppress 404 errors
          );
          if (contactResponse.properties?.email) {
            contactEmails.push(contactResponse.properties.email);
          }
        } catch (error) {
          logger.warn(`Failed to get email for contact ${contactId}:`, error);
        }
      }

      return {
        title: task.properties.hs_task_subject || "Untitled Task",
        status: task.properties.hs_task_status || "UNKNOWN",
        priority: this.mapHubSpotPriorityToLocal(
          task.properties.hs_task_priority
        ),
        contactEmails,
      };
    } catch (error) {
      logger.error(`❌ Failed to get task details for ${taskId}:`, error);
      return null;
    }
  }

  // Deletes tasks from HubSpot by ID, permanently removing task records and returning deletion success status.
  async deleteTask(taskId: string): Promise<boolean> {
    try {
      await this.makeRequest(`/crm/v3/objects/tasks/${taskId}`, "DELETE");
      logger.info(`✅ Deleted task ${taskId}`);
      return true;
    } catch (error) {
      logger.error(`Failed to delete task ${taskId}:`, error);
      return false;
    }
  }

  // Records task notification status in local database to prevent duplicate notifications, tracking which tasks have been processed.
  async markTaskAsNotified(taskId: string): Promise<boolean> {
    try {
      // Insert the task into the database
      const insertResult = await db
        .insert(notifiedTasksTable)
        .values({
          taskId,
        })
        .onConflictDoNothing()
        .returning();

      // Log the result
      if (!(insertResult && insertResult.length > 0)) {
        logger.info(
          `⚠️ Task ${taskId} was not inserted (may already exist in notified_tasks)`
        );
      }

      // Clean up old entries - Use 30 days for overdue tasks to prevent re-notifications
      // Only clean up entries that are older than 30 days to give overdue tasks time to be resolved
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      const deleteResult = await db
        .delete(notifiedTasksTable)
        .where(lt(notifiedTasksTable.notifiedAt, thirtyDaysAgo))
        .returning();

      // Log cleanup only if records were actually deleted
      if (deleteResult && deleteResult.length > 0) {
        logger.info(
          `🗑️ Cleaned up ${deleteResult.length} old notification records`
        );
      }

      return true;
    } catch (error) {
      logger.error("❌ Failed to mark task as notified - Error details:", {
        error,
        taskId,
        errorMessage: error instanceof Error ? error.message : "Unknown error",
        errorStack: error instanceof Error ? error.stack : undefined,
        errorName: error instanceof Error ? error.name : undefined,
      });

      // Check if it's a database connection error
      if (error instanceof Error && error.message.includes("relation")) {
        logger.error(
          "🚨 Database table 'notified_tasks' may not exist. Please run migrations."
        );
      }

      return false;
    }
  }

  // Checks local database to determine if a task has already been notified, preventing duplicate notification sending.
  async hasTaskBeenNotified(taskId: string): Promise<boolean> {
    try {
      const result = await db
        .select()
        .from(notifiedTasksTable)
        .where(eq(notifiedTasksTable.taskId, taskId))
        .limit(1);

      const hasBeenNotified = result.length > 0;

      return hasBeenNotified;
    } catch (error) {
      logger.error(
        "❌ Failed to check if task has been notified - Error details:",
        {
          error,
          taskId,
          errorMessage:
            error instanceof Error ? error.message : "Unknown error",
          errorStack: error instanceof Error ? error.stack : undefined,
          errorName: error instanceof Error ? error.name : undefined,
        }
      );

      // Check if it's a database connection error
      if (error instanceof Error && error.message.includes("relation")) {
        logger.error(
          "🚨 Database table 'notified_tasks' may not exist. Please run migrations."
        );
      }

      // Return false to allow the notification to proceed in case of database errors
      return false;
    }
  }

  // Retrieves due tasks that haven't been notified yet by combining HubSpot data with local notification tracking,
  // returning unprocessed task data.
  async getAllDueTasksNotYetNotified(): Promise<TaskScheduleData[]> {
    try {
      const allDueTasks = await this.getAllDueTasks();
      const notYetNotified: TaskScheduleData[] = [];

      for (const task of allDueTasks) {
        const alreadyNotified = await this.hasTaskBeenNotified(task.taskId);
        if (!alreadyNotified) {
          notYetNotified.push(task);
        }
      }

      return notYetNotified;
    } catch (error) {
      logger.error("Failed to get due tasks not yet notified:", error);
      return [];
    }
  }

  // Fetches overdue and due tasks from HubSpot API within a 6-hour lookback window (to catch missed tasks during downtime)
  // and 5-minute lookahead window (for upcoming tasks), then formats them for notification processing.
  async getDueTasksFromHubSpot(): Promise<TaskScheduleData[]> {
    try {
      const now = Date.now();
      // Look back 6 hours for overdue tasks to catch any missed due to system downtime
      const sixHoursAgo = now - 6 * 60 * 60 * 1000;
      // Look ahead 5 minutes for upcoming tasks
      const fiveMinutesFromNow = now + 5 * 60 * 1000;

      // Get tasks from HubSpot that are overdue (up to 6 hours) or due within the next 5 minutes
      const dueTasks = await this.getTasksByReminder(
        sixHoursAgo,
        fiveMinutesFromNow
      );

      if (dueTasks.length === 0) {
        return [];
      }

      // Convert HubSpot tasks to TaskScheduleData format
      const taskScheduleData: TaskScheduleData[] = [];

      for (const task of dueTasks) {
        try {
          // Get associated contacts for this task
          const contactIds = await this.getTaskContacts(task.id);
          const contactEmails: string[] = [];

          // Get email addresses for contacts
          for (const contactId of contactIds) {
            try {
              const contactResponse = await this.makeRequest(
                `/crm/v3/objects/contacts/${contactId}`,
                "GET",
                undefined,
                true // Suppress 404 errors for contact lookup
              );
              if (contactResponse.properties?.email) {
                contactEmails.push(contactResponse.properties.email);
              }
            } catch (error) {
              logger.warn(
                `Failed to get email for contact ${contactId}:`,
                error
              );
            }
          }

          const reminderTimestamp = parseInt(
            task.properties.hs_timestamp || "0"
          );
          const isOverdue = reminderTimestamp < now;

          // Log overdue tasks for monitoring
          if (isOverdue) {
            const hoursOverdue = Math.floor(
              (now - reminderTimestamp) / (1000 * 60 * 60)
            );
          }

          const scheduleData: TaskScheduleData = {
            taskId: task.id,
            title: task.properties.hs_task_subject || "Untitled Task",
            notes: task.properties.hs_task_body || "",
            reminderTimestamp,
            contactEmails,
            meetingTitle: "HubSpot Task", // We don't have meeting context for existing tasks so tossing this placeholder
            priority: this.mapHubSpotPriorityToLocal(
              task.properties.hs_task_priority
            ),
          };

          taskScheduleData.push(scheduleData);
        } catch (error) {
          logger.error(`Failed to process task ${task.id}:`, error);
        }
      }
      return taskScheduleData;
    } catch (error) {
      logger.error("Failed to get due tasks from HubSpot:", error);
      return [];
    }
  }

  // Maps HubSpot priority format to local priority strings, converting API response data to application-compatible format.
  private mapHubSpotPriorityToLocal(hubspotPriority: string): string {
    switch (hubspotPriority?.toUpperCase()) {
      case "HIGH":
        return "high";
      case "MEDIUM":
        return "medium";
      case "LOW":
        return "low";
      default:
        return "medium";
    }
  }

  // Retrieves all due tasks from HubSpot regardless of notification status, providing comprehensive view of overdue and due tasks.
  async getAllDueTasks(): Promise<TaskScheduleData[]> {
    try {
      // Get tasks only from HubSpot API
      const hubspotTasks = await this.getDueTasksFromHubSpot();

      return hubspotTasks;
    } catch (error) {
      logger.error("Failed to get all due tasks:", error);
      return [];
    }
  }

  // Retrieves only overdue tasks from HubSpot that are past their due date.
  async getOverdueTasks(): Promise<TaskScheduleData[]> {
    try {
      const allTasks = await this.getDueTasksFromHubSpot();
      const now = Date.now();

      const overdueTasks = allTasks.filter(
        (task) => task.reminderTimestamp < now
      );

      return overdueTasks;
    } catch (error) {
      logger.error("Failed to get overdue tasks:", error);
      return [];
    }
  }

  // Retrieves overdue tasks that haven't been notified yet.
  async getOverdueTasksNotYetNotified(): Promise<TaskScheduleData[]> {
    try {
      const overdueTasks = await this.getOverdueTasks();
      const notYetNotified: TaskScheduleData[] = [];

      for (const task of overdueTasks) {
        const alreadyNotified = await this.hasTaskBeenNotified(task.taskId);
        if (!alreadyNotified) {
          notYetNotified.push(task);
        }
      }

      return notYetNotified;
    } catch (error) {
      logger.error("Failed to get overdue tasks not yet notified:", error);
      return [];
    }
  }

  // Handles complete task workflow including HubSpot update, task details fetching, and Slack notification coordination,
  // providing a single method for task completion from various sources (Slack, API, etc).
  async handleTaskCompletion(
    taskId: string,
    completedBy: string,
    taskNotificationService?: any
  ): Promise<{
    success: boolean;
    taskDetails?: {
      title: string;
      status: string;
      priority: string;
      contactEmails: string[];
    } | null;
    error?: string;
  }> {
    try {
      // Get task details before marking complete (for better notifications)
      const taskDetails = await this.getTaskDetails(taskId);

      if (!taskDetails) {
        logger.error(`❌ Could not fetch task details for ${taskId}`);
        return {
          success: false,
          error: "Task not found or inaccessible",
        };
      }

      // Mark task as completed in HubSpot
      const success = await this.markTaskCompleted(taskId);

      if (!success) {
        logger.error(
          `❌ Failed to mark task ${taskId} as completed in HubSpot`
        );
        return {
          success: false,
          taskDetails,
          error: "Failed to update task status in HubSpot",
        };
      }

      // Send completion notification if service is provided
      if (taskNotificationService) {
        try {
          await taskNotificationService.sendTaskCompletedNotification(
            taskDetails.title,
            taskId,
            completedBy
          );
        } catch (notificationError) {
          logger.warn(
            `❌ Failed to send completion notification for task ${taskId}:`,
            notificationError
          );
          // Don't fail the entire operation if notification fails
        }
      }

      return {
        success: true,
        taskDetails,
      };
    } catch (error) {
      logger.error(`❌ Error handling task completion for ${taskId}:`, error);
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "Unknown error occurred",
      };
    }
  }
}

export default HubSpotTaskService;
export { TaskScheduleData, HubSpotTaskResponse };
