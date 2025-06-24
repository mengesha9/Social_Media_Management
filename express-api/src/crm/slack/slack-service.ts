import { FirefliesData, ClaudeMeetingAnalysis } from "../prompts/base-prompt";

interface SlackMessage {
  text: string;
  blocks?: Array<{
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
  }>;
}

export class SlackService {
  private webhookUrl: string | undefined;

  constructor() {
    this.webhookUrl =
      process.env.SLACK_CRM_WEBHOOK_URL || process.env.SLACK_WEBHOOK_URL;

    if (!this.webhookUrl) {
      console.warn("SLACK_CRM_WEBHOOK_URL not found in environment variables");
    }
  }

  private async sendWebhookMessage(
    message: SlackMessage
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.webhookUrl) {
      return {
        success: false,
        error: "Slack webhook URL not configured",
      };
    }

    try {
      const response = await fetch(this.webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(message),
      });

      if (response.ok) {
        return { success: true };
      }

      const responseText = await response.text();
      return {
        success: false,
        error: `HTTP ${response.status}: ${responseText}`,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async sendInternalMeetingNotification(
    firefliesData: FirefliesData,
    claudeAnalysis: ClaudeMeetingAnalysis | null
  ): Promise<void> {
    try {
      const message = this.buildInternalMeetingMessage(
        firefliesData,
        claudeAnalysis
      );
      console.log("📨 Sending internal meeting notification to Slack...");

      const result = await this.sendWebhookMessage(message);

      if (result.success) {
        console.log(
          "✅ Internal meeting notification sent to Slack successfully!"
        );
      } else {
        console.error("❌ Failed to send Slack notification:", result.error);
      }
    } catch (error) {
      console.error("❌ Error sending Slack notification:", error);
    }
  }

  private buildInternalMeetingMessage(
    data: FirefliesData,
    claudeAnalysis: ClaudeMeetingAnalysis | null
  ): SlackMessage {
    const duration = Math.round(data.transcript.duration);
    const date = new Date(data.transcript.date);

    const blocks = [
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
          emoji: true,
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
          emoji: true,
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
          emoji: true,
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
          emoji: true,
          text: `*Key Points:*\n${data.transcript.summary.bullet_gist.substring(0, 500)}${data.transcript.summary.bullet_gist.length > 500 ? "..." : ""}`,
        },
      });
    }

    // Add transcript link
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        emoji: true,
        text: `📄 <${data.transcript.transcript_url}|View Full Transcript>`,
      },
    });

    // Add meeting link if available
    if (data.transcript.meeting_link) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          emoji: true,
          text: `🔗 <${data.transcript.meeting_link}|Original Meeting Link>`,
        },
      });
    }

    return {
      text: `Internal Meeting: ${data.transcript.title}`,
      blocks,
    };
  }
}
