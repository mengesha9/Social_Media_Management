import { Router } from "express";
import ClaudeService from "./claude/claude-service";
import { SlackService } from "./slack/slack-service";
import { MeetingAssignmentService } from "./meeting-assignment/meeting-assignment-service";
import { MeetingStorageService } from "./meeting-assignment/meeting-storage-service";
import assignmentRouter from "./meeting-assignment/assignment-router";
import { ContactLinkingService } from "./contact-linking/contact-linking-service";
import logger from "@squib/logger";

const router = Router();

// Middleware for parsing Slack form-encoded payloads
router.use("/slack/interactive", (req, res, next) => {
  // Slack sends interactive payloads as application/x-www-form-urlencoded
  // Express urlencoded middleware should handle this, but we ensure it's available
  if (
    req.headers["content-type"]?.includes("application/x-www-form-urlencoded")
  ) {
    next();
  } else {
    res
      .status(400)
      .json({ error: "Invalid content type for Slack interactive endpoint" });
  }
});

const claudeService = new ClaudeService();
const meetingAssignmentService = new MeetingAssignmentService();
const meetingStorageService = new MeetingStorageService();
const contactLinkingService = new ContactLinkingService();

// Initialize Slack service with error handling
let slackService: SlackService | null = null;
try {
  slackService = new SlackService();
} catch (error) {
  logger.warn("⚠️ Slack service initialization failed:", error);
  logger.warn("Internal meetings will not be sent to Slack");
}

// All HubSpot-related endpoints have been removed

// Contact Linking Endpoints

// Search across all contact types (CRM, Users, Inbound)
router.get("/contacts/search", async (req, res) => {
  try {
    const { q: query, limit = 20 } = req.query;

    if (!query || typeof query !== "string") {
      return res.status(400).json({
        success: false,
        message: "Query parameter 'q' is required",
      });
    }

    const results = await contactLinkingService.searchAllContactTypes(
      query,
      Number(limit)
    );

    res.status(200).json({
      success: true,
      data: results,
      message: `Found ${results.length} contacts matching "${query}"`,
    });
  } catch (error) {
    logger.error("❌ Contact search failed:", error);
    res.status(500).json({
      success: false,
      message: "Failed to search contacts",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get unified view of a linked contact group
router.get("/contacts/:type/:id/linked", async (req, res) => {
  try {
    const { type, id } = req.params;

    if (!["crm", "user", "inbound"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact type. Must be 'crm', 'user', or 'inbound'",
      });
    }

    const unifiedGroup = await contactLinkingService.getLinkedContactGroup(
      type as "crm" | "user" | "inbound",
      id
    );

    res.status(200).json({
      success: true,
      data: unifiedGroup,
      message: `Retrieved unified contact group for ${type}:${id}`,
    });
  } catch (error) {
    logger.error("❌ Failed to get unified contact group:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve unified contact group",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Manually link contacts
router.post("/contacts/link", async (req, res) => {
  try {
    const {
      primaryContact,
      contactsToLink,
      adminUserId,
      notes,
    } = req.body;

    // Validation
    if (!primaryContact?.type || !primaryContact?.id) {
      return res.status(400).json({
        success: false,
        message: "primaryContact with type and id is required",
      });
    }

    if (!Array.isArray(contactsToLink) || contactsToLink.length === 0) {
      return res.status(400).json({
        success: false,
        message: "contactsToLink array is required and must not be empty",
      });
    }

    if (!adminUserId) {
      return res.status(400).json({
        success: false,
        message: "adminUserId is required",
      });
    }

    const result = await contactLinkingService.linkContacts({
      primaryContact,
      contactsToLink,
      adminUserId,
      notes,
    });

    const statusCode = result.success ? 200 : 207; // 207 for partial success

    res.status(statusCode).json({
      success: result.success,
      message: `${result.linksCreated} link(s) created${result.errors.length > 0 ? ` with ${result.errors.length} error(s)` : ""}`,
      data: {
        linksCreated: result.linksCreated,
        errors: result.errors,
      },
    });
  } catch (error) {
    logger.error("❌ Failed to link contacts:", error);
    res.status(500).json({
      success: false,
      message: "Failed to link contacts",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Remove a contact link
router.delete("/contacts/link/:linkId", async (req, res) => {
  try {
    const { linkId } = req.params;
    const { adminUserId } = req.body;

    if (!adminUserId) {
      return res.status(400).json({
        success: false,
        message: "adminUserId is required in request body",
      });
    }

    const result = await contactLinkingService.unlinkContacts(linkId, adminUserId);

    if (result.success) {
      res.status(200).json({
        success: true,
        message: "Contact link removed successfully",
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || "Failed to remove contact link",
      });
    }
  } catch (error) {
    logger.error("❌ Failed to unlink contacts:", error);
    res.status(500).json({
      success: false,
      message: "Failed to remove contact link",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get contact link history for audit trail
router.get("/contacts/links/history", async (req, res) => {
  try {
    const { limit = 50 } = req.query;

    const history = await contactLinkingService.getLinkHistory(Number(limit));

    res.status(200).json({
      success: true,
      data: history,
      message: `Retrieved ${history.length} link history entries`,
    });
  } catch (error) {
    logger.error("❌ Failed to get link history:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve link history",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Mount meeting assignment routes
router.use("/meeting-assignments", assignmentRouter);

export default router;
