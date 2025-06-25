import {
  ClaudeTaskRecommendation,
  FirefliesData,
} from "../prompts/base-prompt";

interface HubSpotTask {
  properties: {
    hs_task_subject: string;
    hs_task_body?: string;
    hs_task_type: string;
    hs_task_priority: string;
    hs_task_status: string;
    hs_timestamp: string; // Unix timestamp in milliseconds when the task is due
    hubspot_owner_id?: string;
    hs_task_reminders?: string; // JSON string for reminder settings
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
      console.warn("HUBSPOT_ACCESS_TOKEN not found in environment variables");
    }
  }

  private async makeRequest(
    endpoint: string,
    method: string = "GET",
    data?: any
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
        console.error(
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
      console.error("HubSpot API request failed:", error);
      throw error;
    }
  }

  private mapPriorityToHubSpot(priority: string): string {
    const priorityMapping: { [key: string]: string } = {
      low: "LOW",
      medium: "MEDIUM",
      high: "HIGH",
    };
    return priorityMapping[priority] || "MEDIUM";
  }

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

  private calculateReminderTimestamp(daysUntilReminder: number): number {
    const now = new Date();
    const reminderDate = new Date(
      now.getTime() + daysUntilReminder * 24 * 60 * 60 * 1000
    );
    return reminderDate.getTime();
  }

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

      console.log("Creating HubSpot task:", {
        title: taskRecommendation.title,
        type: taskRecommendation.task_type,
        priority: taskRecommendation.priority,
        reminderDate: new Date(reminderTimestamp).toISOString(),
        contactCount: contactIds.length,
      });

      const response: HubSpotTaskResponse = await this.makeRequest(
        "/crm/v3/objects/tasks",
        "POST",
        taskData
      );

      console.log(`✅ Successfully created HubSpot task: ${response.id}`);

      return {
        taskId: response.id,
        reminderTimestamp,
      };
    } catch (error) {
      console.error("Failed to create HubSpot task:", error);
      return null;
    }
  }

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
• Meeting Link: ${firefliesData.transcript.meeting_link}
• Transcript: ${firefliesData.transcript.transcript_url}

Task Details:
• Type: ${taskRecommendation.task_type}
• Priority: ${taskRecommendation.priority}
• Estimated Duration: ${taskRecommendation.estimated_duration_minutes || "Not specified"} minutes
• Assigned to: ${taskRecommendation.assigned_to}
    `.trim();
  }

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
      console.error("Failed to get tasks by reminder:", error);
      return [];
    }
  }

  async getTaskContacts(taskId: string): Promise<string[]> {
    try {
      const response = await this.makeRequest(
        `/crm/v3/objects/tasks/${taskId}/associations/contacts`
      );

      return response.results?.map((assoc: any) => assoc.id) || [];
    } catch (error) {
      console.error(`Failed to get contacts for task ${taskId}:`, error);
      return [];
    }
  }

  async markTaskCompleted(taskId: string): Promise<boolean> {
    try {
      await this.makeRequest(`/crm/v3/objects/tasks/${taskId}`, "PATCH", {
        properties: {
          hs_task_status: "COMPLETED",
        },
      });

      console.log(`✅ Marked task ${taskId} as completed`);
      return true;
    } catch (error) {
      console.error(`Failed to mark task ${taskId} as completed:`, error);
      return false;
    }
  }

  async deleteTask(taskId: string): Promise<boolean> {
    try {
      await this.makeRequest(`/crm/v3/objects/tasks/${taskId}`, "DELETE");
      console.log(`✅ Deleted task ${taskId}`);
      return true;
    } catch (error) {
      console.error(`Failed to delete task ${taskId}:`, error);
      return false;
    }
  }

  // Store task schedule data for Slack notifications
  async storeTaskSchedule(
    taskScheduleData: TaskScheduleData
  ): Promise<boolean> {
    try {
      // For now, we'll store this in memory or a simple file
      // In production, this should be stored in a database
      const scheduleFile =
        process.env.TASK_SCHEDULE_FILE || "./task_schedules.json";

      let schedules: TaskScheduleData[] = [];
      try {
        const { readFileSync } = await import("fs");
        const data = readFileSync(scheduleFile, "utf8");
        schedules = JSON.parse(data);
      } catch (error) {
        // File doesn't exist or is empty, start with empty array
      }

      schedules.push(taskScheduleData);

      const { writeFileSync } = await import("fs");
      writeFileSync(scheduleFile, JSON.stringify(schedules, null, 2));

      console.log(
        `✅ Stored task schedule for task ${taskScheduleData.taskId}`
      );
      return true;
    } catch (error) {
      console.error("Failed to store task schedule:", error);
      return false;
    }
  }

  async getTasksForNotification(): Promise<TaskScheduleData[]> {
    try {
      const scheduleFile =
        process.env.TASK_SCHEDULE_FILE || "./task_schedules.json";
      const { readFileSync } = await import("fs");

      const data = readFileSync(scheduleFile, "utf8");
      const allSchedules: TaskScheduleData[] = JSON.parse(data);

      const now = Date.now();
      const fiveMinutesAgo = now - 5 * 60 * 1000; // 5 minutes ago
      const fiveMinutesFromNow = now + 5 * 60 * 1000; // 5 minutes from now

      // Return tasks that should be reminded about now (within a 10-minute window)
      return allSchedules.filter(
        (schedule) =>
          schedule.reminderTimestamp >= fiveMinutesAgo &&
          schedule.reminderTimestamp <= fiveMinutesFromNow
      );
    } catch (error) {
      console.error("Failed to get tasks for notification:", error);
      return [];
    }
  }

  async removeTaskFromSchedule(taskId: string): Promise<boolean> {
    try {
      const scheduleFile =
        process.env.TASK_SCHEDULE_FILE || "./task_schedules.json";
      const { readFileSync, writeFileSync } = await import("fs");

      const data = readFileSync(scheduleFile, "utf8");
      const allSchedules: TaskScheduleData[] = JSON.parse(data);

      const updatedSchedules = allSchedules.filter(
        (schedule) => schedule.taskId !== taskId
      );

      writeFileSync(scheduleFile, JSON.stringify(updatedSchedules, null, 2));

      console.log(`✅ Removed task ${taskId} from schedule`);
      return true;
    } catch (error) {
      console.error("Failed to remove task from schedule:", error);
      return false;
    }
  }

  // Track notified tasks to prevent duplicates
  async markTaskAsNotified(taskId: string): Promise<boolean> {
    try {
      const notifiedFile =
        process.env.NOTIFIED_TASKS_FILE || "./notified_tasks.json";
      const { readFileSync, writeFileSync } = await import("fs");

      let notifiedTasks: { taskId: string; notifiedAt: number }[] = [];
      try {
        const data = readFileSync(notifiedFile, "utf8");
        notifiedTasks = JSON.parse(data);
      } catch (error) {
        // File doesn't exist or is empty, start with empty array
      }

      // Add this task to notified list
      notifiedTasks.push({
        taskId,
        notifiedAt: Date.now(),
      });

      // Clean up old entries (older than 7 days)
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      notifiedTasks = notifiedTasks.filter(
        (task) => task.notifiedAt > sevenDaysAgo
      );

      writeFileSync(notifiedFile, JSON.stringify(notifiedTasks, null, 2));

      console.log(`✅ Marked task ${taskId} as notified`);
      return true;
    } catch (error) {
      console.error("Failed to mark task as notified:", error);
      return false;
    }
  }

  async hasTaskBeenNotified(taskId: string): Promise<boolean> {
    try {
      const notifiedFile =
        process.env.NOTIFIED_TASKS_FILE || "./notified_tasks.json";
      const { readFileSync } = await import("fs");

      const data = readFileSync(notifiedFile, "utf8");
      const notifiedTasks: { taskId: string; notifiedAt: number }[] =
        JSON.parse(data);

      return notifiedTasks.some((task) => task.taskId === taskId);
    } catch (error) {
      // File doesn't exist or is empty, task hasn't been notified
      return false;
    }
  }

  // Enhanced version that filters out already notified tasks
  async getAllDueTasksNotYetNotified(): Promise<TaskScheduleData[]> {
    try {
      const allDueTasks = await this.getAllDueTasks();
      const notYetNotified: TaskScheduleData[] = [];

      for (const task of allDueTasks) {
        const alreadyNotified = await this.hasTaskBeenNotified(task.taskId);
        if (!alreadyNotified) {
          notYetNotified.push(task);
        } else {
          console.log(
            `Skipping already notified task: ${task.title} (${task.taskId})`
          );
        }
      }

      return notYetNotified;
    } catch (error) {
      console.error("Failed to get due tasks not yet notified:", error);
      return [];
    }
  }

  // NEW METHOD: Get due tasks directly from HubSpot API
  async getDueTasksFromHubSpot(): Promise<TaskScheduleData[]> {
    try {
      const now = Date.now();
      const fiveMinutesAgo = now - 5 * 60 * 1000;
      const fiveMinutesFromNow = now + 5 * 60 * 1000;

      console.log("🔍 Checking HubSpot for due tasks...");

      // Get tasks from HubSpot that are due within the next 5 minutes
      const dueTasks = await this.getTasksByReminder(
        fiveMinutesAgo,
        fiveMinutesFromNow
      );

      if (dueTasks.length === 0) {
        console.log("No due tasks found in HubSpot");
        return [];
      }

      console.log(`Found ${dueTasks.length} due task(s) in HubSpot`);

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
                "GET"
              );
              if (contactResponse.properties?.email) {
                contactEmails.push(contactResponse.properties.email);
              }
            } catch (error) {
              console.warn(
                `Failed to get email for contact ${contactId}:`,
                error
              );
            }
          }

          const scheduleData: TaskScheduleData = {
            taskId: task.id,
            title: task.properties.hs_task_subject || "Untitled Task",
            notes: task.properties.hs_task_body || "",
            reminderTimestamp: parseInt(task.properties.hs_timestamp || "0"),
            contactEmails,
            meetingTitle: "HubSpot Task", // We don't have meeting context for existing tasks
            priority: this.mapHubSpotPriorityToLocal(
              task.properties.hs_task_priority
            ),
          };

          taskScheduleData.push(scheduleData);
        } catch (error) {
          console.error(`Failed to process task ${task.id}:`, error);
        }
      }

      return taskScheduleData;
    } catch (error) {
      console.error("Failed to get due tasks from HubSpot:", error);
      return [];
    }
  }

  // Helper method to map HubSpot priority back to our format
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

  // Enhanced method that checks both local storage AND HubSpot
  async getAllDueTasks(): Promise<TaskScheduleData[]> {
    try {
      console.log("🔍 Checking for due tasks from all sources...");

      // Get tasks from both sources
      const [localTasks, hubspotTasks] = await Promise.all([
        this.getTasksForNotification(), // Local file-based tasks
        this.getDueTasksFromHubSpot(), // Direct HubSpot API tasks
      ]);

      // Combine and deduplicate by taskId
      const allTasks = [...localTasks, ...hubspotTasks];
      const uniqueTasks = allTasks.filter(
        (task, index, self) =>
          index === self.findIndex((t) => t.taskId === task.taskId)
      );

      console.log(
        `Found ${localTasks.length} local tasks, ${hubspotTasks.length} HubSpot tasks`
      );
      console.log(`Total unique due tasks: ${uniqueTasks.length}`);

      return uniqueTasks;
    } catch (error) {
      console.error("Failed to get all due tasks:", error);
      return [];
    }
  }
}

export default HubSpotTaskService;
export { TaskScheduleData, HubSpotTaskResponse };
