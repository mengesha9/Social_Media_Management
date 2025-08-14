import { Router } from "express";
import { CalService, CalWebhookPayload } from "./cal-service";
import logger from "@squib/logger";

const router = Router();
const calService = new CalService();

// Processes Cal.com webhook notifications to handle booking events, extracting booking data and syncing it with CRM systems,
// returning success status and processed data.
router.post("/webhook", async (req, res) => {
  try {
    const webhookData: CalWebhookPayload = req.body;

    // Handle Cal.com test ping - check if payload is missing or uid is null
    if (!webhookData.payload || !webhookData.payload?.uid) {
      logger.info("📅 Cal.com test ping received", {
        event: webhookData.triggerEvent || "TEST_PING",
      });
      
      return res.status(200).json({
        success: true,
        message: "Cal.com test ping acknowledged",
        test: true,
      });
    }

    logger.info("📅 Cal.com webhook received:", {
      event: webhookData.triggerEvent,
      bookingId: webhookData.payload?.uid,
    });

    const result = await calService.processWebhook(webhookData);

    res.status(200).json({
      success: true,
      message: "Cal.com webhook processed successfully",
      data: result,
    });
  } catch (error) {
    logger.error("❌ Error processing Cal.com webhook:", error);
    res.status(500).json({
      success: false,
      message: "Failed to process Cal.com webhook",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Retrieves all bookings associated with a specific contact ID from Cal.com, filtering by contact reference and
// returning an array of booking details.
router.get("/bookings/contact/:contactId", async (req, res) => {
  try {
    const { contactId } = req.params;
    const bookings = await calService.getContactBookings(contactId);

    res.status(200).json({
      success: true,
      data: bookings,
    });
  } catch (error) {
    logger.error("❌ Error fetching contact bookings:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Fetches upcoming bookings from Cal.com with an optional limit parameter, sorting by date and returning a
// list of future scheduled meetings.
router.get("/bookings/upcoming", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const bookings = await calService.getUpcomingBookings(limit);

    res.status(200).json({
      success: true,
      data: bookings,
    });
  } catch (error) {
    logger.error("❌ Error fetching upcoming bookings:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Generates booking statistics including total bookings, completion rates, and trends,
// aggregating Cal.com data to return analytical metrics.
router.get("/bookings/stats", async (req, res) => {
  try {
    const stats = await calService.getBookingStats();

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    logger.error("❌ Error fetching booking stats:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Retrieves all available meeting types configured in Cal.com, including their settings and availability rules,
// returning a list of bookable event types.
router.get("/meeting-types", async (req, res) => {
  try {
    const meetingTypes = await calService.getMeetingTypes();

    res.status(200).json({
      success: true,
      data: meetingTypes,
    });
  } catch (error) {
    logger.error("❌ Error fetching meeting types:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

export default router;
