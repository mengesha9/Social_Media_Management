import HubSpotTaskService, {
  TaskScheduleData,
} from "./hubspot/hubspot-task-service";
import TaskNotificationService from "./slack/task-notification-service";

class TaskScheduler {
  private hubspotTaskService: HubSpotTaskService;
  private notificationService: TaskNotificationService;
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning = false;
  private checkIntervalMinutes: number;

  constructor(checkIntervalMinutes: number = 5) {
    this.hubspotTaskService = new HubSpotTaskService();
    this.notificationService = new TaskNotificationService();
    this.checkIntervalMinutes = checkIntervalMinutes;
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      console.log("Task scheduler is already running");
      return;
    }

    this.isRunning = true;
    console.log(
      `🚀 Starting task scheduler (checking every ${this.checkIntervalMinutes} minutes)`
    );

    // Run an initial check
    await this.checkAndNotifyTasks();

    // Set up recurring checks
    this.intervalId = setInterval(
      async () => {
        await this.checkAndNotifyTasks();
      },
      this.checkIntervalMinutes * 60 * 1000
    );

    console.log("✅ Task scheduler started successfully");
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      console.log("Task scheduler is not running");
      return;
    }

    this.isRunning = false;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    console.log("⏹️ Task scheduler stopped");
  }

  private async checkAndNotifyTasks(): Promise<void> {
    try {
      console.log("⏰ Checking for task reminders...");

      // Get tasks that need reminders (excluding already notified ones)
      const tasksToNotify =
        await this.hubspotTaskService.getAllDueTasksNotYetNotified();

      if (tasksToNotify.length === 0) {
        console.log("No task reminders due at this time");
        return;
      }

      console.log(`Found ${tasksToNotify.length} task(s) needing reminders`);

      // Process each task
      for (const taskData of tasksToNotify) {
        await this.processTaskReminder(taskData);
      }
    } catch (error) {
      console.error("Error checking for task reminders:", error);

      // Send error notification to Slack
      await this.notificationService.sendTaskErrorNotification(
        "Failed to check for task reminders",
        error instanceof Error ? error.message : "Unknown error"
      );
    }
  }

  private async processTaskReminder(taskData: TaskScheduleData): Promise<void> {
    try {
      console.log(
        `Processing reminder for task: ${taskData.title} (ID: ${taskData.taskId})`
      );

      // Send Slack notification
      const notificationSent =
        await this.notificationService.sendTaskReminder(taskData);

      if (notificationSent) {
        // Mark task as notified to prevent duplicates
        await this.hubspotTaskService.markTaskAsNotified(taskData.taskId);
        // Also remove from local schedule if it exists
        await this.hubspotTaskService.removeTaskFromSchedule(taskData.taskId);
        console.log(`✅ Processed reminder for task: ${taskData.title}`);
      } else {
        console.error(
          `❌ Failed to send notification for task: ${taskData.title}`
        );

        // Send error notification
        await this.notificationService.sendTaskErrorNotification(
          `Failed to send reminder for task: ${taskData.title}`,
          `Task ID: ${taskData.taskId}`
        );
      }
    } catch (error) {
      console.error(
        `Error processing reminder for task ${taskData.taskId}:`,
        error
      );

      // Send error notification
      await this.notificationService.sendTaskErrorNotification(
        `Failed to process task reminder: ${taskData.title}`,
        error instanceof Error ? error.message : "Unknown error"
      );
    }
  }

  // Manual method to check for tasks immediately
  async checkNow(): Promise<{
    totalTasks: number;
    successfulNotifications: number;
    failedNotifications: number;
  }> {
    console.log("🔍 Manual task reminder check initiated");

    try {
      const tasksToNotify =
        await this.hubspotTaskService.getAllDueTasksNotYetNotified();

      if (tasksToNotify.length === 0) {
        console.log("No task reminders due");
        return {
          totalTasks: 0,
          successfulNotifications: 0,
          failedNotifications: 0,
        };
      }

      let successfulNotifications = 0;
      let failedNotifications = 0;

      for (const taskData of tasksToNotify) {
        try {
          const notificationSent =
            await this.notificationService.sendTaskReminder(taskData);

          if (notificationSent) {
            await this.hubspotTaskService.markTaskAsNotified(taskData.taskId);
            await this.hubspotTaskService.removeTaskFromSchedule(
              taskData.taskId
            );
            successfulNotifications++;
          } else {
            failedNotifications++;
          }
        } catch (error) {
          console.error(`Error processing task ${taskData.taskId}:`, error);
          failedNotifications++;
        }
      }

      console.log(
        `Manual check complete: ${successfulNotifications} successful, ${failedNotifications} failed`
      );

      return {
        totalTasks: tasksToNotify.length,
        successfulNotifications,
        failedNotifications,
      };
    } catch (error) {
      console.error("Error during manual task check:", error);
      throw error;
    }
  }

  // Get scheduler status
  getStatus(): {
    isRunning: boolean;
    checkInterval: number;
    uptime?: number;
    nextCheck?: string;
  } {
    const status = {
      isRunning: this.isRunning,
      checkInterval: this.checkIntervalMinutes,
    };

    if (this.isRunning && this.intervalId) {
      // Note: This is an approximation since we can't get exact next execution time from setInterval
      const nextCheckTime = new Date(
        Date.now() + this.checkIntervalMinutes * 60 * 1000
      );
      return {
        ...status,
        nextCheck: nextCheckTime.toISOString(),
      };
    }

    return status;
  }

  // Test the notification system
  async testNotifications(): Promise<boolean> {
    console.log("🧪 Testing task notification system");

    try {
      const testResult = await this.notificationService.testConnection();

      if (testResult) {
        console.log("✅ Task notification system test passed");
      } else {
        console.log("❌ Task notification system test failed");
      }

      return testResult;
    } catch (error) {
      console.error("Task notification test error:", error);
      return false;
    }
  }

  // Clean up old/completed tasks from schedule
  async cleanupSchedule(): Promise<{ removedTasks: number }> {
    try {
      console.log("🧹 Cleaning up task schedule...");

      const allTasks = await this.hubspotTaskService.getTasksForNotification();
      const now = Date.now();
      const oneDayAgo = now - 24 * 60 * 60 * 1000; // 24 hours ago

      let removedTasks = 0;

      for (const task of allTasks) {
        // Remove tasks that were scheduled more than 24 hours ago
        if (task.reminderTimestamp < oneDayAgo) {
          await this.hubspotTaskService.removeTaskFromSchedule(task.taskId);
          removedTasks++;
          console.log(`Removed expired task from schedule: ${task.title}`);
        }
      }

      console.log(`✅ Cleanup complete: removed ${removedTasks} expired tasks`);
      return { removedTasks };
    } catch (error) {
      console.error("Error during schedule cleanup:", error);
      throw error;
    }
  }
}

export default TaskScheduler;
