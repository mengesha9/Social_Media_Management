import { FirefliesData, ClaudeMeetingAnalysis } from "../prompts/basePrompt";

export interface SlackBlock {
  type: string;
  text?: {
    type: string;
    text: string;
    emoji?: boolean;
  };
  fields?: Array<{
    type: string;
    text: string;
  }>;
  elements?: Array<{
    type: string;
    text: string;
    url?: string;
  }>;
}

export interface SlackMessage {
  text: string;
  blocks?: SlackBlock[];
  username?: string;
  icon_emoji?: string;
  channel?: string;
}

export interface SlackServiceConfig {
  webhookUrl: string;
  defaultChannel?: string;
  defaultUsername?: string;
  defaultIcon?: string;
}

export interface SlackSendResult {
  success: boolean;
  error?: string;
  channel?: string;
  messageType?: string;
}

export enum SlackChannel {
  CRM_INTERNAL = "crm-internal",
  SALES_ALERTS = "sales-alerts",
  GENERAL = "general",
  DEV_ALERTS = "dev-alerts",
}

export enum SlackMessageType {
  INTERNAL_MEETING = "internal_meeting",
  SALES_ALERT = "sales_alert",
  SYSTEM_ALERT = "system_alert",
  TEST_MESSAGE = "test_message",
}

export class SlackService {
  private config: SlackServiceConfig;

  constructor(webhookUrl?: string) {
    const configuredWebhookUrl =
      webhookUrl ||
      process.env.SLACK_CRM_WEBHOOK_URL ||
      process.env.SLACK_WEBHOOK_URL;

    if (!configuredWebhookUrl) {
      throw new Error(
        "Slack webhook URL is required. Set SLACK_CRM_WEBHOOK_URL or SLACK_WEBHOOK_URL environment variable."
      );
    }

    this.config = {
      webhookUrl: configuredWebhookUrl,
      defaultChannel: process.env.SLACK_DEFAULT_CHANNEL || "#crm-internal",
      defaultUsername: process.env.SLACK_BOT_USERNAME || "Squib CRM Bot",
      defaultIcon: process.env.SLACK_BOT_ICON || ":robot_face:",
    };
  }

  // Sends a raw Slack message with formatting, applying default configuration and handling errors,
  // returning success status and channel information.
  async sendMessage(
    message: SlackMessage,
    options?: {
      channel?: string;
      messageType?: SlackMessageType;
    }
  ): Promise<SlackSendResult> {
    try {
      // Apply defaults
      const finalMessage: SlackMessage = {
        ...message,
        username: message.username || this.config.defaultUsername,
        icon_emoji: message.icon_emoji || this.config.defaultIcon,
        channel:
          options?.channel || message.channel || this.config.defaultChannel,
      };

      console.log(
        `📨 Sending ${options?.messageType || "generic"} message to Slack channel: ${finalMessage.channel}`
      );

      const response = await fetch(this.config.webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(finalMessage),
      });

      if (response.ok) {
        console.log("✅ Slack message sent successfully!");
        return {
          success: true,
          channel: finalMessage.channel,
          messageType: options?.messageType,
        };
      }

      const responseText = await response.text();
      const error = `HTTP ${response.status}: ${responseText}`;
      console.error("❌ Failed to send Slack message:", error);

      return {
        success: false,
        error,
        channel: finalMessage.channel,
        messageType: options?.messageType,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error("❌ Error sending Slack message:", errorMessage);

      return {
        success: false,
        error: errorMessage,
        channel: options?.channel,
        messageType: options?.messageType,
      };
    }
  }

  // Sends a formatted notification to Slack for internal meetings, including meeting details and Claude analysis,
  // returning delivery status and metadata.
  async sendInternalMeetingNotification(
    firefliesData: FirefliesData,
    claudeAnalysis: ClaudeMeetingAnalysis | null,
    channel?: string
  ): Promise<SlackSendResult> {
    const message = this.buildInternalMeetingMessage(
      firefliesData,
      claudeAnalysis
    );

    return this.sendMessage(message, {
      channel: channel || `#${SlackChannel.CRM_INTERNAL}`,
      messageType: SlackMessageType.INTERNAL_MEETING,
    });
  }

  // Sends sales alert notifications with priority levels and custom fields, formatting content with emojis and
  // structured blocks, returning delivery confirmation.
  async sendSalesAlert(
    title: string,
    content: string,
    options?: {
      channel?: string;
      priority?: "low" | "medium" | "high";
      additionalFields?: Array<{
        title: string;
        value: string;
        short?: boolean;
      }>;
    }
  ): Promise<SlackSendResult> {
    const priorityEmoji = {
      low: ":information_source:",
      medium: ":warning:",
      high: ":rotating_light:",
    };

    const emoji = priorityEmoji[options?.priority || "medium"];

    const blocks: SlackBlock[] = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `${emoji} ${title}`,
          emoji: true,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: content,
        },
      },
    ];

    // Add additional fields if provided
    if (options?.additionalFields && options.additionalFields.length > 0) {
      blocks.push({
        type: "section",
        fields: options.additionalFields.map((field) => ({
          type: "mrkdwn",
          text: `*${field.title}:*\n${field.value}`,
        })),
      });
    }

    const message: SlackMessage = {
      text: title,
      blocks,
    };

    return this.sendMessage(message, {
      channel: options?.channel || `#${SlackChannel.SALES_ALERTS}`,
      messageType: SlackMessageType.SALES_ALERT,
    });
  }

  // Sends system alert notifications for errors and debugging, including context data and formatted error details,
  // returning notification status.
  async sendSystemAlert(
    title: string,
    error: string,
    context?: Record<string, any>,
    channel?: string
  ): Promise<SlackSendResult> {
    const blocks: SlackBlock[] = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `:warning: ${title}`,
          emoji: true,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Error:* ${error}`,
        },
      },
    ];

    // Add context if provided
    if (context) {
      const contextText = Object.entries(context)
        .map(([key, value]) => `*${key}:* ${JSON.stringify(value)}`)
        .join("\n");

      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Context:*\n${contextText}`,
        },
      });
    }

    const message: SlackMessage = {
      text: title,
      blocks,
    };

    return this.sendMessage(message, {
      channel: channel || `#${SlackChannel.DEV_ALERTS}`,
      messageType: SlackMessageType.SYSTEM_ALERT,
    });
  }

  // Sends test messages to verify Slack integration functionality, with customizable content and channel targeting,
  // returning verification results.
  async sendTestMessage(
    channel?: string,
    customMessage?: string
  ): Promise<SlackSendResult> {
    const timestamp = new Date().toISOString();
    const testMessage =
      customMessage ||
      `Hello from Squib CRM! This is a test message sent at ${timestamp}`;

    const message: SlackMessage = {
      text: testMessage,
      blocks: [
        {
          type: "header",
          text: {
            type: "plain_text",
            text: ":white_check_mark: Slack Integration Test",
            emoji: true,
          },
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: testMessage,
          },
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*Sent from:* CRM Integration Service\n*Timestamp:* ${timestamp}`,
          },
        },
      ],
    };

    return this.sendMessage(message, {
      channel: channel || `#${SlackChannel.CRM_INTERNAL}`,
      messageType: SlackMessageType.TEST_MESSAGE,
    });
  }

  // Builds formatted Slack message blocks for internal meeting notifications, extracting key details from Fireflies data
  // and Claude analysis for presentation.
  private buildInternalMeetingMessage(
    data: FirefliesData,
    claudeAnalysis: ClaudeMeetingAnalysis | null
  ): SlackMessage {
    const duration = Math.round(data.transcript.duration);
    const date = new Date(data.transcript.date);

    const blocks: SlackBlock[] = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: "🏢 Internal Meeting Recorded",
          emoji: true,
        },
      },
      {
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*Meeting:*\n${data.transcript.title}`,
          },
          {
            type: "mrkdwn",
            text: `*Date:*\n${date.toLocaleDateString()} ${date.toLocaleTimeString()}`,
          },
        ],
      },
      {
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*Duration:*\n${duration} minutes`,
          },
          {
            type: "mrkdwn",
            text: `*Host:*\n${data.transcript.host_email || "Unknown"}`,
          },
        ],
      },
    ];

    // Add participants if we have Claude analysis
    if (claudeAnalysis && claudeAnalysis.participants.length > 0) {
      const participantsList = claudeAnalysis.participants
        .map((p) => `• ${p.first_name} ${p.last_name}`)
        .join("\n");

      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Participants:*\n${participantsList}`,
        },
      });
    } else {
      // Fallback to email list
      const participantsList = data.transcript.participants
        .slice(0, 5)
        .join("\n• ");

      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Participants:*\n• ${participantsList}${data.transcript.participants.length > 5 ? "\n• ..." : ""}`,
        },
      });
    }

    // Add summary
    if (data.transcript.summary.gist) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Summary:*\n${data.transcript.summary.gist.substring(0, 500)}${data.transcript.summary.gist.length > 500 ? "..." : ""}`,
        },
      });
    }

    // Add key points
    if (data.transcript.summary.bullet_gist) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Key Points:*\n${data.transcript.summary.bullet_gist.substring(0, 500)}${data.transcript.summary.bullet_gist.length > 500 ? "..." : ""}`,
        },
      });
    }

    // Add transcript link
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `📄 <${data.transcript.transcript_url}|View Full Transcript>`,
      },
    });

    // Add meeting link if available
    if (data.transcript.meeting_link) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `🔗 <${data.transcript.meeting_link}|Original Meeting Link>`,
        },
      });
    }

    // Add divider
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: "_Automatically generated from Fireflies integration_",
      },
    });

    return {
      text: `Internal Meeting: ${data.transcript.title}`,
      blocks,
    };
  }

  // Returns the current Slack service configuration excluding sensitive webhook URLs, providing visibility into service settings.
  getConfig(): Partial<SlackServiceConfig> {
    return {
      defaultChannel: this.config.defaultChannel,
      defaultUsername: this.config.defaultUsername,
      defaultIcon: this.config.defaultIcon,
      webhookUrl: this.config.webhookUrl
        ? `${this.config.webhookUrl.substring(0, 50)}...`
        : undefined,
    };
  }
}
