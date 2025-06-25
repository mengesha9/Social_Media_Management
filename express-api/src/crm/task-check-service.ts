import HubSpotTaskService, {
  TaskScheduleData,
} from "./hubspot/hubspot-task-service";
import TaskNotificationService from "./slack/task-notification-service";
import { readFileSync, writeFileSync } from "fs";

interface TaskCheckResult {
  success: boolean;
  totalTasks: number;
  successfulNotifications: number;
  failedNotifications: number;
  skippedTasks: number;
  tasks: Array<{
    taskId: string;
    title: string;
    priority: string;
    dueDate: string;
    contactEmails: string[];
    status: "notified" | "failed" | "skipped";
  }>;
  errors?: string[];
}

class TaskCheckService {
  private hubspotTaskService: HubSpotTaskService;
  private notificationService: TaskNotificationService;
  private notifiedTasksFile: string;

  constructor() {
    this.hubspotTaskService = new HubSpotTaskService();
    this.notificationService = new TaskNotificationService();
    this.notifiedTasksFile =
      process.env.NOTIFIED_TASKS_FILE || "./notified_tasks.json";
  }

  /**
   * Main method called by Go service to check for due tasks and send notifications
   */
  async checkDueTasksAndNotify(): Promise<TaskCheckResult> {
    console.log("🔍 Checking for due tasks from Go service request...");

    const result: TaskCheckResult = {
      success: true,
      totalTasks: 0,
      successfulNotifications: 0,
      failedNotifications: 0,
      skippedTasks: 0,
      tasks: [],
      errors: [],
    };

    try {
      // Clean up old notification records first
      await this.cleanupOldNotificationRecords();

      // Get all due tasks from HubSpot
      const dueTasks =
        await this.hubspotTaskService.getAllDueTasksNotYetNotified();

      result.totalTasks = dueTasks.length;

      if (dueTasks.length === 0) {
        console.log("No due tasks found that need notifications");
        return result;
      }

      console.log(
        `Found ${dueTasks.length} due task(s) that need notifications`
      );

      // Process each task
      for (const task of dueTasks) {
        try {
          // Check if already notified (double-check for safety)
          const alreadyNotified =
            await this.hubspotTaskService.hasTaskBeenNotified(task.taskId);

          if (alreadyNotified) {
            console.log(
              `⏭️ Skipping already notified task: ${task.title} (${task.taskId})`
            );
            result.skippedTasks++;
            result.tasks.push({
              taskId: task.taskId,
              title: task.title,
              priority: task.priority,
              dueDate: new Date(task.reminderTimestamp).toISOString(),
              contactEmails: task.contactEmails,
              status: "skipped",
            });
            continue;
          }

          // Send notification
          const notificationSent =
            await this.notificationService.sendTaskReminder(task);

          if (notificationSent) {
            // Mark as notified to prevent duplicates
            await this.hubspotTaskService.markTaskAsNotified(task.taskId);
            result.successfulNotifications++;

            console.log(
              `✅ Successfully sent notification for task: ${task.title} (${task.taskId})`
            );

            result.tasks.push({
              taskId: task.taskId,
              title: task.title,
              priority: task.priority,
              dueDate: new Date(task.reminderTimestamp).toISOString(),
              contactEmails: task.contactEmails,
              status: "notified",
            });
          } else {
            result.failedNotifications++;
            result.errors?.push(
              `Failed to send notification for task: ${task.title} (${task.taskId})`
            );

            console.error(
              `❌ Failed to send notification for task: ${task.title} (${task.taskId})`
            );

            result.tasks.push({
              taskId: task.taskId,
              title: task.title,
              priority: task.priority,
              dueDate: new Date(task.reminderTimestamp).toISOString(),
              contactEmails: task.contactEmails,
              status: "failed",
            });
          }
        } catch (error) {
          result.failedNotifications++;
          const errorMessage = `Error processing task ${task.taskId}: ${error instanceof Error ? error.message : "Unknown error"}`;
          result.errors?.push(errorMessage);
          console.error(errorMessage, error);

          result.tasks.push({
            taskId: task.taskId,
            title: task.title,
            priority: task.priority,
            dueDate: new Date(task.reminderTimestamp).toISOString(),
            contactEmails: task.contactEmails,
            status: "failed",
          });
        }
      }

      // Log summary
      console.log(`📊 Task check completed:`);
      console.log(`   Total tasks: ${result.totalTasks}`);
      console.log(
        `   Successful notifications: ${result.successfulNotifications}`
      );
      console.log(`   Failed notifications: ${result.failedNotifications}`);
      console.log(`   Skipped tasks: ${result.skippedTasks}`);
    } catch (error) {
      console.error("❌ Task check failed:", error);
      result.success = false;
      result.errors?.push(
        `Task check failed: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }

    return result;
  }

  /**
   * Clean up notification records older than 7 days
   */
  private async cleanupOldNotificationRecords(): Promise<void> {
    try {
      let notifiedTasks: { taskId: string; notifiedAt: number }[] = [];

      try {
        const data = readFileSync(this.notifiedTasksFile, "utf8");
        notifiedTasks = JSON.parse(data);
      } catch (error) {
        // File doesn't exist or is empty, nothing to clean
        return;
      }

      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const initialCount = notifiedTasks.length;

      notifiedTasks = notifiedTasks.filter(
        (task) => task.notifiedAt > sevenDaysAgo
      );

      const cleanedCount = initialCount - notifiedTasks.length;

      if (cleanedCount > 0) {
        writeFileSync(
          this.notifiedTasksFile,
          JSON.stringify(notifiedTasks, null, 2)
        );
        console.log(`🧹 Cleaned up ${cleanedCount} old notification record(s)`);
      }
    } catch (error) {
      console.warn("⚠️ Failed to cleanup old notification records:", error);
    }
  }

  /**
   * Get current notification status (for debugging/monitoring)
   */
  async getNotificationStatus(): Promise<{
    totalNotified: number;
    notifiedToday: number;
    oldestRecord: string | null;
    newestRecord: string | null;
  }> {
    try {
      const data = readFileSync(this.notifiedTasksFile, "utf8");
      const notifiedTasks: { taskId: string; notifiedAt: number }[] =
        JSON.parse(data);

      const now = Date.now();
      const oneDayAgo = now - 24 * 60 * 60 * 1000;

      const notifiedToday = notifiedTasks.filter(
        (task) => task.notifiedAt > oneDayAgo
      ).length;

      const timestamps = notifiedTasks.map((task) => task.notifiedAt);
      const oldestTimestamp =
        timestamps.length > 0 ? Math.min(...timestamps) : null;
      const newestTimestamp =
        timestamps.length > 0 ? Math.max(...timestamps) : null;

      return {
        totalNotified: notifiedTasks.length,
        notifiedToday,
        oldestRecord: oldestTimestamp
          ? new Date(oldestTimestamp).toISOString()
          : null,
        newestRecord: newestTimestamp
          ? new Date(newestTimestamp).toISOString()
          : null,
      };
    } catch (error) {
      return {
        totalNotified: 0,
        notifiedToday: 0,
        oldestRecord: null,
        newestRecord: null,
      };
    }
  }

  /**
   * Manual cleanup method for maintenance
   */
  async manualCleanup(): Promise<{ cleaned: number; remaining: number }> {
    try {
      let notifiedTasks: { taskId: string; notifiedAt: number }[] = [];

      try {
        const data = readFileSync(this.notifiedTasksFile, "utf8");
        notifiedTasks = JSON.parse(data);
      } catch (error) {
        return { cleaned: 0, remaining: 0 };
      }

      const initialCount = notifiedTasks.length;
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

      notifiedTasks = notifiedTasks.filter(
        (task) => task.notifiedAt > sevenDaysAgo
      );

      writeFileSync(
        this.notifiedTasksFile,
        JSON.stringify(notifiedTasks, null, 2)
      );

      const cleaned = initialCount - notifiedTasks.length;

      console.log(
        `🧹 Manual cleanup completed: removed ${cleaned} old records, ${notifiedTasks.length} remaining`
      );

      return { cleaned, remaining: notifiedTasks.length };
    } catch (error) {
      console.error("Failed to perform manual cleanup:", error);
      throw error;
    }
  }
}

export default TaskCheckService;
export { TaskCheckResult };
