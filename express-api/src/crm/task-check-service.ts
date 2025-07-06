import HubSpotTaskService, {
  TaskScheduleData,
} from "./hubspot/hubspot-task-service";
import TaskNotificationService from "./slack/task-notification-service";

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

  constructor() {
    this.hubspotTaskService = new HubSpotTaskService();
    this.notificationService = new TaskNotificationService();
  }

  /**
   * Main method called by Go service to check for due tasks and send notifications
   */
  async checkDueTasksAndNotify(): Promise<TaskCheckResult> {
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
      // Get all due tasks from HubSpot
      const dueTasks =
        await this.hubspotTaskService.getAllDueTasksNotYetNotified();

      result.totalTasks = dueTasks.length;

      if (dueTasks.length === 0) {
        return result;
      }

      // Process each task
      for (const task of dueTasks) {
        try {
          // Check if already notified (double-check for safety)
          const alreadyNotified =
            await this.hubspotTaskService.hasTaskBeenNotified(task.taskId);

          if (alreadyNotified) {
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
            const errorMsg = `Failed to send notification for task: ${task.title} (${task.taskId})`;
            result.errors?.push(errorMsg);

            console.error(`❌ ${errorMsg}`);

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
          console.error(`❌ ${errorMessage}`, error);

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

      // Log summary only if there were tasks processed or errors
      if (
        result.totalTasks > 0 ||
        (result.errors && result.errors.length > 0)
      ) {
        console.log(
          `📊 Task check: ${result.successfulNotifications} sent, ${result.skippedTasks} skipped, ${result.failedNotifications} failed`
        );
      }

      if (result.errors && result.errors.length > 0) {
        console.log(`   🚨 Errors encountered: ${result.errors.length}`);
        result.errors.forEach((error, index) => {
          console.log(`      ${index + 1}. ${error}`);
        });
      }
    } catch (error) {
      console.error("❌ Task check failed:", error);
      result.success = false;
      result.errors?.push(
        `Task check failed: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }

    return result;
  }
}

export default TaskCheckService;
export { TaskCheckResult };
