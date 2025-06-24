#!/usr/bin/env node

/**
 * Slack Integration Setup Helper
 *
 * This script helps you set up and verify your Slack integration.
 * It checks environment variables and provides setup instructions.
 *
 * Usage:
 * tsx src/crm/setup-slack.ts
 * tsx src/crm/setup-slack.ts check
 * tsx src/crm/setup-slack.ts test
 */

import dotenv from "dotenv";
import { SlackService } from "./slack/slack-service";

dotenv.config();

class SlackSetupHelper {
  checkEnvironment(): boolean {
    console.log("🔧 Checking Slack environment configuration...\n");

    const requiredVars = ["EXPRESS_SECRET"];
    const slackVars = ["SLACK_CRM_WEBHOOK_URL", "SLACK_WEBHOOK_URL"];
    const optionalVars = [
      "SLACK_DEFAULT_CHANNEL",
      "SLACK_BOT_USERNAME",
      "SLACK_BOT_ICON",
    ];

    let hasRequiredVars = true;
    let hasSlackWebhook = false;

    // Check required variables
    console.log("📋 Required Environment Variables:");
    requiredVars.forEach((varName) => {
      const value = process.env[varName];
      if (value) {
        console.log(`✅ ${varName}: Set`);
      } else {
        console.log(`❌ ${varName}: Missing`);
        hasRequiredVars = false;
      }
    });

    // Check Slack webhook
    console.log("\n📋 Slack Webhook Configuration:");
    slackVars.forEach((varName) => {
      const value = process.env[varName];
      if (value) {
        console.log(`✅ ${varName}: ${value.substring(0, 50)}...`);
        hasSlackWebhook = true;
      } else {
        console.log(`❌ ${varName}: Not set`);
      }
    });

    // Check optional variables
    console.log("\n📋 Optional Slack Configuration:");
    optionalVars.forEach((varName) => {
      const value = process.env[varName];
      if (value) {
        console.log(`✅ ${varName}: ${value}`);
      } else {
        console.log(`⚪ ${varName}: Using default`);
      }
    });

    console.log("\n" + "=".repeat(60));

    if (!hasRequiredVars) {
      console.log("❌ Missing required environment variables!");
      return false;
    }

    if (!hasSlackWebhook) {
      console.log("❌ No Slack webhook URL configured!");
      this.showSetupInstructions();
      return false;
    }

    console.log("✅ Environment configuration looks good!");
    return true;
  }

  showSetupInstructions(): void {
    console.log("\n📚 SLACK SETUP INSTRUCTIONS");
    console.log("=".repeat(60));
    console.log("1. Go to your Slack workspace");
    console.log("2. Navigate to Apps > Incoming Webhooks");
    console.log("3. Click 'Add to Slack' or 'Create New App'");
    console.log("4. Choose the channel where you want notifications");
    console.log("5. Copy the webhook URL that looks like:");
    console.log(
      "   https://hooks.slack.com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXXXXXX"
    );
    console.log("6. Add it to your .env file:");
    console.log(
      "   SLACK_CRM_WEBHOOK_URL=https://hooks.slack.com/services/..."
    );
    console.log("\n📋 Optional Configuration:");
    console.log("   SLACK_DEFAULT_CHANNEL=#crm-internal");
    console.log("   SLACK_BOT_USERNAME=Squib CRM Bot");
    console.log("   SLACK_BOT_ICON=:robot_face:");
    console.log("\n🔗 More info: https://api.slack.com/messaging/webhooks");
  }

  async testConnection(): Promise<boolean> {
    console.log("🧪 Testing Slack connection...\n");

    try {
      const slackService = new SlackService();

      console.log("📡 Sending test message...");
      const result = await slackService.testConnection();

      if (result.success) {
        console.log("✅ Test message sent successfully!");
        console.log(`   Channel: ${result.channel}`);
        console.log(`   Message Type: ${result.messageType}`);
        console.log("\n🎉 Slack integration is working correctly!");
        return true;
      } else {
        console.error("❌ Test message failed:");
        console.error(`   Error: ${result.error}`);
        console.error(`   Channel: ${result.channel}`);
        return false;
      }
    } catch (error) {
      console.error("💥 Connection test error:", error);
      return false;
    }
  }

  async testInternalMeeting(): Promise<boolean> {
    console.log("🏢 Testing internal meeting notification...\n");

    try {
      const slackService = new SlackService();

      // Sample internal meeting data
      const testMeetingData = {
        transcript: {
          id: "setup-test-001",
          title: "Slack Integration Setup Test",
          date: Date.now(),
          duration: 5,
          transcript_url: "https://test.example.com/transcript/setup-test-001",
          host_email: "setup@heysquib.com",
          organizer_email: "test@heysquib.com",
          meeting_link: "https://meet.google.com/setup-test",
          participants: ["setup@heysquib.com", "test@heysquib.com"],
          summary: {
            short_overview: "Setup test for Slack integration",
            bullet_gist:
              "• Testing Slack integration\n• Verifying message formatting\n• Confirming webhook connectivity",
            gist: "This is a test meeting to verify that the Slack integration is working correctly. We're testing the message formatting and webhook connectivity.",
          },
        },
      };

      console.log("📡 Sending test internal meeting notification...");
      const result = await slackService.sendInternalMeetingNotification(
        testMeetingData,
        null, // No Claude analysis for this test
        "#crm-internal"
      );

      if (result.success) {
        console.log("✅ Internal meeting notification sent successfully!");
        console.log(`   Channel: ${result.channel}`);
        console.log(`   Message Type: ${result.messageType}`);
        console.log("\n🎉 Internal meeting notifications are working!");
        return true;
      } else {
        console.error("❌ Internal meeting notification failed:");
        console.error(`   Error: ${result.error}`);
        return false;
      }
    } catch (error) {
      console.error("💥 Internal meeting test error:", error);
      return false;
    }
  }

  showQuickStart(): void {
    console.log("🚀 SLACK INTEGRATION QUICK START");
    console.log("=".repeat(60));
    console.log("1. Set up your Slack webhook URL (if not done):");
    console.log("   tsx src/crm/setup-slack.ts check");
    console.log("");
    console.log("2. Test basic connectivity:");
    console.log("   tsx src/crm/setup-slack.ts test");
    console.log("");
    console.log("3. Test internal meeting flow:");
    console.log("   tsx src/crm/test-slack-integration.ts internal-meeting");
    console.log("");
    console.log("4. Test full CRM flow with internal meeting:");
    console.log("   tsx src/crm/test-slack-integration.ts crm-flow");
    console.log("");
    console.log("5. Run comprehensive tests:");
    console.log("   tsx src/crm/test-slack-integration.ts all");
    console.log("");
    console.log("📚 Need help? Check the setup instructions:");
    console.log("   tsx src/crm/setup-slack.ts");
  }
}

async function main() {
  const command = process.argv[2] || "help";
  const helper = new SlackSetupHelper();

  console.log("🔧 Slack Integration Setup Helper\n");

  switch (command) {
    case "check":
    case "env":
      helper.checkEnvironment();
      break;

    case "test":
    case "test-connection":
      if (helper.checkEnvironment()) {
        await helper.testConnection();
      }
      break;

    case "test-internal":
    case "internal":
      if (helper.checkEnvironment()) {
        await helper.testInternalMeeting();
      }
      break;

    case "instructions":
    case "setup":
      helper.showSetupInstructions();
      break;

    case "quickstart":
    case "quick":
      helper.showQuickStart();
      break;

    case "help":
    default:
      console.log("📋 Available commands:");
      console.log("  check          - Check environment configuration");
      console.log("  test           - Test Slack connection");
      console.log("  test-internal  - Test internal meeting notification");
      console.log("  instructions   - Show Slack webhook setup instructions");
      console.log("  quickstart     - Show quick start guide");
      console.log("");
      console.log("💡 Start with: tsx src/crm/setup-slack.ts check");
      break;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export { SlackSetupHelper };
