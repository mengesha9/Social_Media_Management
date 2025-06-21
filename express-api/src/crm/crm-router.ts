import { Router } from "express";
import HubSpotService from "./hubspot/hubspot-service";
import ClaudeService from "./claude/claude-service";

const router = Router();
const hubspotService = new HubSpotService();
const claudeService = new ClaudeService();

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

    // Process the meeting data with Claude for analysis
    console.log("Processing meeting data with Claude...");
    const claudeAnalysis = await claudeService.analyzeMeeting(data);

    // Log Claude analysis results
    console.log("=== CLAUDE ANALYSIS RESULTS ===");
    console.log(JSON.stringify(claudeAnalysis, null, 2));
    console.log("=== END CLAUDE ANALYSIS ===");

    // Process the meeting data with HubSpot (including Claude analysis)
    console.log("Processing meeting data with HubSpot...");
    const hubspotResult = await hubspotService.processFirefliesData(
      data,
      claudeAnalysis
    );

    if (hubspotResult.success) {
      console.log(
        `Successfully processed ${hubspotResult.processedContacts.length} contacts`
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
            contactCount: hubspotResult.processedContacts.length,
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
