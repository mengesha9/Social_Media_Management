import { TaskScheduleData } from "../hubspot/hubspot-task-service";
import HubSpotTaskService from "../hubspot/hubspot-task-service";
import EmailGeneratorService, {
  GeneratedEmail,
} from "../claude/email-generator-service";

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
  private emailGenerator: EmailGeneratorService;
  private hubspotTaskService: HubSpotTaskService;

  constructor() {
    this.webhookUrl = process.env.SLACK_CRM_WEBHOOK_URL || "";
    this.fallbackWebhookUrl = process.env.SLACK_WEBHOOK_URL || "";
    this.defaultChannel = process.env.SLACK_DEFAULT_CHANNEL || "#crm-tasks";
    this.botUsername = process.env.SLACK_BOT_USERNAME || "Squib Task Bot";
    this.botIcon = process.env.SLACK_BOT_ICON || ":alarm_clock:";
    this.emailGenerator = new EmailGeneratorService();
    this.hubspotTaskService = new HubSpotTaskService();

    if (!this.webhookUrl && !this.fallbackWebhookUrl) {
      console.warn("No Slack webhook URLs configured for task notifications");
    }
  }

  // Sends formatted Slack messages via webhook with error handling and payload logging, returning success status of message delivery.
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
      return true;
    } catch (error) {
      console.error("Failed to send task notification to Slack:", error);
      console.error("Payload that failed:", JSON.stringify(payload, null, 2));
      return false;
    }
  }

  // Formats task priority levels with colored emoji indicators for visual priority representation in Slack notifications.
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

  // Generates AI-powered email content for task reminders using Claude, falling back to basic notifications on failure,
  // returning delivery success status.
  async sendTaskReminder(taskData: TaskScheduleData): Promise<boolean> {
    try {
      console.log("🔔 Generating email for task reminder...");

      // Generate email using Claude
      const emailResult = await this.emailGenerator.generateEmailForTask({
        taskData,
      });

      if (!emailResult.success || !emailResult.email) {
        console.error(
          "Failed to generate email, falling back to basic notification"
        );
        return this.sendBasicTaskReminder(taskData);
      }

      return this.sendEmailTaskNotification(taskData, emailResult.email);
    } catch (error) {
      console.error("Error in sendTaskReminder:", error);
      return this.sendBasicTaskReminder(taskData);
    }
  }

  // Sends comprehensive Slack notifications with generated email content, including subject, body, and actionable
  // buttons for task management.
  private async sendEmailTaskNotification(
    taskData: TaskScheduleData,
    generatedEmail: GeneratedEmail
  ): Promise<boolean> {
    const reminderTime = new Date(taskData.reminderTimestamp).toLocaleString();

    // Calculate overdue status
    const now = Date.now();
    const isOverdue = taskData.reminderTimestamp < now;
    const timeDifference = Math.abs(now - taskData.reminderTimestamp);
    const hoursOverdue = Math.floor(timeDifference / (1000 * 60 * 60));
    const daysOverdue = Math.floor(timeDifference / (1000 * 60 * 60 * 24));

    let overdueStatus = "";
    let headerEmoji = "📧";

    // If our service goes down or for any reason we don't catch tasks quickly, we get
    // stronger ( ⏰ -> ⚠️ -> 🚨) emojis to get the attention of the team.
    if (isOverdue) {
      if (daysOverdue >= 7) {
        overdueStatus = `🚨 CRITICAL: ${daysOverdue} days overdue`;
        headerEmoji = "🚨";
      } else if (daysOverdue >= 1) {
        overdueStatus = `⚠️ URGENT: ${daysOverdue} day(s) overdue`;
        headerEmoji = "⚠️";
      } else if (hoursOverdue >= 1) {
        overdueStatus = `⏰ ${hoursOverdue} hour(s) overdue`;
        headerEmoji = "⏰";
      }
    }

    const blocks: any[] = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `${headerEmoji} Draft Email${overdueStatus ? ` - ${overdueStatus}` : ""}`,
          emoji: true,
        },
      },
      {
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*Task:* ${taskData.title}`,
          },
          {
            type: "mrkdwn",
            text: `*Priority:* ${taskData.priority.toUpperCase()}`,
          },
          {
            type: "mrkdwn",
            text: `*Contacts:* ${taskData.contactEmails.join(", ") || "None"}`,
          },
          {
            type: "mrkdwn",
            text: `*Due:* ${reminderTime}${isOverdue ? ` (${overdueStatus})` : ""}`,
          },
        ],
      },
      {
        type: "divider",
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Email Subject:*\n${generatedEmail.subject}`,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Email Body:*\n\`\`\`${generatedEmail.body}\`\`\``,
        },
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `💡 Suggested send time: ${generatedEmail.estimatedSendTime || "ASAP"} | Tone: ${generatedEmail.tone}`,
          },
        ],
      },
      {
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
      },
    ];

    const message: SlackTaskNotification = {
      text: `Task Email Generated: ${generatedEmail.subject}${overdueStatus ? ` (${overdueStatus})` : ""}`,
      blocks,
      icon_emoji: isOverdue ? ":warning:" : ":email:",
    };

    console.log(
      `🔍 Sending email notification for task: ${taskData.title}${overdueStatus ? ` - ${overdueStatus}` : ""}`
    );
    return await this.sendSlackMessage(message);
  }

  // Sends basic task reminder notifications without AI-generated content, providing essential task details and HubSpot integration links.
  private async sendBasicTaskReminder(
    taskData: TaskScheduleData
  ): Promise<boolean> {
    const priorityIcon = this.formatPriorityIcon(taskData.priority);
    const reminderTime = new Date(taskData.reminderTimestamp).toLocaleString();

    const sanitizedTitle = taskData.title?.substring(0, 150) || "Untitled Task";
    const sanitizedNotes = taskData.notes?.substring(0, 500) || "";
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
            text: `*Task:* ${sanitizedTitle}`,
          },
          {
            type: "mrkdwn",
            text: `*Priority:* ${taskData.priority?.toUpperCase() || "MEDIUM"}`,
          },
          {
            type: "mrkdwn",
            text: `*Contacts:* ${contactsDisplay}`,
          },
        ],
      },
    ];

    if (sanitizedNotes.trim()) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Notes:* ${sanitizedNotes}`,
        },
      });
    }

    // Add action buttons for task management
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

    const message: SlackTaskNotification = {
      text: `Task Reminder: ${sanitizedTitle}`,
      blocks,
      icon_emoji: ":alarm_clock:",
    };

    return await this.sendSlackMessage(message);
  }

  // Sends notifications for newly created tasks with contact information and reminder scheduling details,
  // returning notification success status.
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

  // Sends completion notifications for finished tasks with completion metadata and assignee information,
  // returning delivery confirmation.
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

  // Sends error notifications for task processing failures with context information and debugging details,
  // returning notification status.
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

  // Sends general system notifications with configurable message types and severity levels for task-related system events,
  // returning delivery status.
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

  // Processes Slack interactive button payload for task completion, handling user interaction data
  // and coordinating with HubSpot API and Slack response formatting.
  async handleSlackTaskCompletion(payload: any): Promise<{
    success: boolean;
    slackResponse: any;
  }> {
    try {
      // Verify this is a button interaction we care about
      if (payload.type !== "block_actions") {
        return {
          success: false,
          slackResponse: {
            response_type: "ephemeral",
            text: "Unknown interaction type",
          },
        };
      }

      const action = payload.actions[0];
      const user = payload.user;

      // Handle "Mark Complete" button clicks
      if (action.action_id === "mark_task_complete") {
        const taskId = action.value;
        const completedBy = user.real_name || user.name;

        console.log(
          `📋 Slack user ${user.name} clicked Mark Complete for task ${taskId}`
        );

        // Use the comprehensive task completion handler from HubSpot service
        const result = await this.hubspotTaskService.handleTaskCompletion(
          taskId,
          completedBy,
          this // Pass this service for completion notifications
        );

        if (result.success && result.taskDetails) {
          const taskTitle = result.taskDetails.title;

          return {
            success: true,
            slackResponse: {
              response_type: "in_channel",
              replace_original: true,
              text: `✅ Task "${taskTitle}" marked as completed by ${completedBy}`,
              blocks: [
                {
                  type: "section",
                  text: {
                    type: "mrkdwn",
                    text: `✅ *Task Completed*\n\n*Task:* ${taskTitle}\n*Completed by:* ${completedBy}\n*Completed at:* ${new Date().toLocaleString()}\n*HubSpot Task ID:* \`${taskId}\`${result.taskDetails.contactEmails.length ? `\n*Contacts:* ${result.taskDetails.contactEmails.join(", ")}` : ""}`,
                  },
                },
                {
                  type: "actions",
                  elements: [
                    {
                      type: "button",
                      text: {
                        type: "plain_text",
                        text: "View in HubSpot",
                        emoji: true,
                      },
                      url: `https://app.hubspot.com/tasks/${taskId}`,
                      style: "primary",
                    },
                  ],
                },
              ],
            },
          };
        } else {
          const taskTitle = result.taskDetails?.title || "Unknown Task";

          return {
            success: false,
            slackResponse: {
              response_type: "ephemeral",
              text: `❌ Failed to mark task "${taskTitle}" as completed. ${result.error || "Please try again or check HubSpot directly."}`,
            },
          };
        }
      } else {
        // Unknown action
        return {
          success: false,
          slackResponse: {
            response_type: "ephemeral",
            text: "Unknown action. Please try again.",
          },
        };
      }
    } catch (error) {
      console.error("❌ Slack task completion error:", error);

      return {
        success: false,
        slackResponse: {
          response_type: "ephemeral",
          text: "❌ An error occurred processing your request. Please try again.",
        },
      };
    }
  }
}

export default TaskNotificationService;
