import { TaskScheduleData } from "../hubspot/hubspot-task-service";

interface SlackTaskNotification {
  text: string;
  blocks?: any[];
  username?: string;
  icon_emoji?: string;
}

class TaskNotificationService {
  private webhookUrl: string;
  private fallbackWebhookUrl: string;
  private defaultChannel: string;
  private botUsername: string;
  private botIcon: string;

  constructor() {
    this.webhookUrl = process.env.SLACK_CRM_WEBHOOK_URL || "";
    this.fallbackWebhookUrl = process.env.SLACK_WEBHOOK_URL || "";
    this.defaultChannel = process.env.SLACK_DEFAULT_CHANNEL || "#crm-tasks";
    this.botUsername = process.env.SLACK_BOT_USERNAME || "Squib Task Bot";
    this.botIcon = process.env.SLACK_BOT_ICON || ":alarm_clock:";

    if (!this.webhookUrl && !this.fallbackWebhookUrl) {
      console.warn("No Slack webhook URLs configured for task notifications");
    }
  }

  private async sendSlackMessage(
    message: SlackTaskNotification
  ): Promise<boolean> {
    const webhookUrl = this.webhookUrl || this.fallbackWebhookUrl;

    if (!webhookUrl) {
      console.error("No Slack webhook URL available for task notification");
      return false;
    }

    const payload = {
      ...message,
      username: message.username || this.botUsername,
      icon_emoji: message.icon_emoji || this.botIcon,
    };

    try {
      console.log(
        `🔍 Sending to Slack webhook: ${webhookUrl.substring(0, 50)}...`
      );
      console.log(
        `📦 Payload size: ${JSON.stringify(payload).length} characters`
      );

      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response
          .text()
          .catch(() => "Unable to read response");
        console.error(
          `Slack webhook failed: ${response.status} ${response.statusText}`
        );
        console.error(`Response body: ${errorText}`);
        console.error(`Payload sent:`, JSON.stringify(payload, null, 2));
        return false;
      }

      const responseText = await response.text();
      console.log("✅ Task notification sent to Slack successfully");
      console.log(`📝 Slack response: ${responseText}`);
      return true;
    } catch (error) {
      console.error("Failed to send task notification to Slack:", error);
      console.error("Payload that failed:", JSON.stringify(payload, null, 2));
      return false;
    }
  }

  private formatPriorityIcon(priority: string): string {
    switch (priority.toLowerCase()) {
      case "high":
        return "🔴";
      case "medium":
        return "🟡";
      case "low":
        return "🟢";
      default:
        return "⚪";
    }
  }

  private formatTimeAgo(timestamp: number): string {
    const now = Date.now();
    const diffMinutes = Math.floor((now - timestamp) / (1000 * 60));

    if (diffMinutes < 1) return "just now";
    if (diffMinutes < 60)
      return `${diffMinutes} minute${diffMinutes === 1 ? "" : "s"} ago`;

    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24)
      return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
  }

  async sendTaskReminder(taskData: TaskScheduleData): Promise<boolean> {
    try {
      const priorityIcon = this.formatPriorityIcon(taskData.priority);
      const reminderTime = new Date(
        taskData.reminderTimestamp
      ).toLocaleString();

      // Sanitize data to prevent Slack API issues
      const sanitizedTitle =
        taskData.title?.substring(0, 150) || "Untitled Task";
      const sanitizedNotes = taskData.notes?.substring(0, 500) || "";
      const sanitizedMeetingTitle =
        taskData.meetingTitle?.substring(0, 100) || "N/A";
      const contactsDisplay =
        taskData.contactEmails?.length > 0
          ? taskData.contactEmails.slice(0, 5).join(", ")
          : "No contacts";

      const blocks: any[] = [
        {
          type: "header",
          text: {
            type: "plain_text",
            text: `${priorityIcon} Task Reminder`,
            emoji: true,
          },
        },
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `*Task:*\n${sanitizedTitle}`,
            },
            {
              type: "mrkdwn",
              text: `*Priority:*\n${taskData.priority?.toUpperCase() || "MEDIUM"}`,
            },
            {
              type: "mrkdwn",
              text: `*Meeting:*\n${sanitizedMeetingTitle}`,
            },
            {
              type: "mrkdwn",
              text: `*Contacts:*\n${contactsDisplay}`,
            },
          ],
        },
      ];

      // Add notes section if available
      if (sanitizedNotes.trim()) {
        blocks.push({
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*Notes:*\n${sanitizedNotes}`,
          },
        });
      }

      // Add action buttons
      blocks.push({
        type: "actions",
        elements: [
          {
            type: "button",
            text: {
              type: "plain_text",
              text: "View in HubSpot",
              emoji: true,
            },
            url: `https://app.hubspot.com/tasks/${taskData.taskId}`,
            style: "primary",
          },
          {
            type: "button",
            text: {
              type: "plain_text",
              text: "Mark Complete",
              emoji: true,
            },
            value: taskData.taskId,
            action_id: "mark_task_complete",
          },
        ],
      });

      // Add context footer
      blocks.push({
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `Reminder: ${reminderTime} | ID: ${taskData.taskId}`,
          },
        ],
      });

      const message: SlackTaskNotification = {
        text: `Task Reminder: ${sanitizedTitle}`,
        blocks,
        icon_emoji: ":alarm_clock:",
      };

      console.log(`🔍 Sending Slack notification for task: ${sanitizedTitle}`);
      console.log(
        `   Webhook URL: ${this.webhookUrl ? "Configured" : "Not configured"}`
      );

      const success = await this.sendSlackMessage(message);

      if (success) {
        console.log(`✅ Task reminder sent for: ${sanitizedTitle}`);
      } else {
        console.log(`❌ Failed to send task reminder for: ${sanitizedTitle}`);
      }

      return success;
    } catch (error) {
      console.error("Failed to send task reminder:", error);
      console.error("Task data:", JSON.stringify(taskData, null, 2));
      return false;
    }
  }

  async sendTaskCreatedNotification(
    taskTitle: string,
    taskId: string,
    contactEmails: string[],
    reminderDate: Date,
    priority: string
  ): Promise<boolean> {
    try {
      const priorityIcon = this.formatPriorityIcon(priority);

      const message: SlackTaskNotification = {
        text: `New Task Created: ${taskTitle}`,
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `${priorityIcon} *New Task Created*\n\n*Task:* ${taskTitle}\n*Priority:* ${priority.toUpperCase()}\n*Contacts:* ${contactEmails.join(", ")}\n*Reminder:* ${reminderDate.toLocaleString()}`,
            },
            accessory: {
              type: "button",
              text: {
                type: "plain_text",
                text: "View in HubSpot",
                emoji: true,
              },
              url: `https://app.hubspot.com/tasks/${taskId}`,
            },
          },
        ],
        icon_emoji: ":new:",
      };

      return await this.sendSlackMessage(message);
    } catch (error) {
      console.error("Failed to send task created notification:", error);
      return false;
    }
  }

  async sendTaskCompletedNotification(
    taskTitle: string,
    taskId: string,
    completedBy?: string
  ): Promise<boolean> {
    try {
      const message: SlackTaskNotification = {
        text: `Task Completed: ${taskTitle}`,
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `✅ *Task Completed*\n\n*Task:* ${taskTitle}\n${completedBy ? `*Completed by:* ${completedBy}\n` : ""}*Task ID:* ${taskId}`,
            },
          },
        ],
        icon_emoji: ":white_check_mark:",
      };

      return await this.sendSlackMessage(message);
    } catch (error) {
      console.error("Failed to send task completed notification:", error);
      return false;
    }
  }

  async sendTaskErrorNotification(
    error: string,
    context?: string
  ): Promise<boolean> {
    try {
      const message: SlackTaskNotification = {
        text: `Task System Error: ${error}`,
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `❌ *Task System Error*\n\n*Error:* ${error}${context ? `\n*Context:* ${context}` : ""}`,
            },
          },
        ],
        icon_emoji: ":warning:",
      };

      return await this.sendSlackMessage(message);
    } catch (error) {
      console.error("Failed to send task error notification:", error);
      return false;
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const message: SlackTaskNotification = {
        text: "Task Notification System Test",
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: "🧪 *Task Notification System Test*\n\nThis is a test message to verify the task notification system is working correctly.",
            },
          },
        ],
        icon_emoji: ":test_tube:",
      };

      return await this.sendSlackMessage(message);
    } catch (error) {
      console.error("Task notification test failed:", error);
      return false;
    }
  }

  async sendTaskSystemNotification(
    title: string,
    message: string,
    type: "info" | "success" | "warning" | "error" = "info"
  ): Promise<boolean> {
    try {
      let icon: string;
      let color: string;

      switch (type) {
        case "success":
          icon = ":white_check_mark:";
          color = "good";
          break;
        case "warning":
          icon = ":warning:";
          color = "warning";
          break;
        case "error":
          icon = ":x:";
          color = "danger";
          break;
        default:
          icon = ":information_source:";
          color = "#36a64f";
          break;
      }

      const slackMessage: SlackTaskNotification = {
        text: `System Notification: ${title}`,
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `${icon} *${title}*\n\n${message}`,
            },
          },
        ],
        icon_emoji: icon,
      };

      return await this.sendSlackMessage(slackMessage);
    } catch (error) {
      console.error("Failed to send system notification:", error);
      return false;
    }
  }
}

export default TaskNotificationService;
