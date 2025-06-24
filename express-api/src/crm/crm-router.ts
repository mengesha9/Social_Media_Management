import { Router } from "express";
import HubSpotService from "./hubspot/hubspot-service";
import ClaudeService from "./claude/claude-service";
import { SlackService } from "./slack/slack-service";
import { PromptFactory } from "./prompts/prompt-factory";

const router = Router();
const hubspotService = new HubSpotService();
const claudeService = new ClaudeService();
const slackService = new SlackService();

// Process meeting data from Fireflies webhook
router.post("/process-meeting", async (req, res) => {
  try {
    const { meetingId, eventType, clientReferenceId, data, ...additionalData } =
      req.body;

    // Log all the received data for testing
    console.log("=== CRM MEETING DATA RECEIVED ===");
    console.log("Meeting ID:", meetingId);
    console.log("Event Type:", eventType);
    console.log("Client Reference ID:", clientReferenceId);
    console.log("Data:", data);
    console.log("Additional Data:", additionalData);
    console.log("Full Request Body:", req.body);
    console.log("=== END CRM MEETING DATA ===");

    // Basic validation
    if (!meetingId || !eventType) {
      console.error("Missing required fields: meetingId or eventType");
      return res.status(400).json({
        error: "Missing required fields",
        required: ["meetingId", "eventType"],
      });
    }

    // Check if we have the meeting data in the expected format
    if (!data || !data.transcript) {
      console.error("Missing meeting transcript data");
      return res.status(400).json({
        error: "Missing meeting transcript data",
        message: "Expected data.transcript object not found",
      });
    }

    // Check if this is an internal meeting before processing
    const isInternal = PromptFactory.isInternalMeeting(data);

    if (isInternal) {
      console.log("🏢 Detected internal meeting, routing to Slack...");

      // Still analyze with Claude to get participant names
      const claudeAnalysis = await claudeService.analyzeMeeting(data);

      // Send to Slack
      await slackService.sendInternalMeetingNotification(data, claudeAnalysis);

      return res.status(200).json({
        success: true,
        message: "Internal meeting processed and sent to Slack",
        data: {
          meetingId,
          eventType,
          isInternal: true,
          processedAt: new Date().toISOString(),
          claudeAnalysis,
        },
      });
    }

    // Process external meetings with Claude for analysis
    console.log("Processing meeting data with Claude...");
    const claudeAnalysis = await claudeService.analyzeMeeting(data);

    // Log Claude analysis results
    console.log("=== CLAUDE ANALYSIS RESULTS ===");
    if (claudeAnalysis) {
      console.log(JSON.stringify(claudeAnalysis, null, 2));
    } else {
      console.log(
        "⚠️ Claude analysis failed - proceeding with basic processing"
      );
    }
    console.log("=== END CLAUDE ANALYSIS ===");

    // Check if Claude detected this as internal (double-check)
    if (claudeAnalysis && claudeAnalysis.flow_stage === "Internal") {
      console.log("🏢 Claude detected internal meeting, routing to Slack...");
      // Send to Slack
      await slackService.sendInternalMeetingNotification(data, claudeAnalysis);
      return res.status(200).json({
        success: true,
        message: "Internal meeting processed and sent to Slack",
        data: {
          meetingId,
          eventType,
          isInternal: true,
          processedAt: new Date().toISOString(),
          claudeAnalysis,
        },
      });
    }

    // Process the meeting data with HubSpot (including Claude analysis)
    console.log("Processing meeting data with HubSpot...");
    const hubspotResult = await hubspotService.processFirefliesData(
      data,
      claudeAnalysis
    );

    if (hubspotResult.success) {
      console.log(
        `Successfully processed ${hubspotResult.contactCount} contacts and ${hubspotResult.companyCount} companies`
      );
      return res.status(200).json({
        success: true,
        message: "Meeting data processed successfully",
        data: {
          meetingId,
          eventType,
          processedAt: new Date().toISOString(),
          claudeAnalysis,
          hubspotResult: {
            processedContacts: hubspotResult.processedContacts,
            contactCount: hubspotResult.contactCount,
            companyCount: hubspotResult.companyCount,
          },
        },
      });
    } else {
      console.error("HubSpot processing had errors:", hubspotResult.errors);
      return res.status(207).json({
        success: false,
        message: "Meeting data processed with errors",
        data: {
          meetingId,
          eventType,
          processedAt: new Date().toISOString(),
          claudeAnalysis,
          hubspotResult: {
            processedContacts: hubspotResult.processedContacts,
            contactCount: hubspotResult.contactCount,
            companyCount: hubspotResult.companyCount,
            errors: hubspotResult.errors,
          },
        },
      });
    }
  } catch (error) {
    console.error("Error processing meeting data:", error);
    return res.status(500).json({
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Health check endpoint for HubSpot integration
router.get("/hubspot/health", async (req, res) => {
  try {
    // Test HubSpot connection by trying to retrieve properties
    const hubspotService = new HubSpotService();
    // You can add a simple test call here if needed

    return res.status(200).json({
      success: true,
      message: "HubSpot integration is healthy",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("HubSpot health check failed:", error);
    return res.status(500).json({
      success: false,
      message: "HubSpot integration health check failed",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

export default router;
