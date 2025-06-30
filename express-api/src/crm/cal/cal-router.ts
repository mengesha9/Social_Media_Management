import { Router } from "express";
import { CalService, CalWebhookPayload } from "./cal-service";

const router = Router();
const calService = new CalService();

// Process Cal.com webhook
router.post("/webhook", async (req, res) => {
  try {
    const webhookData: CalWebhookPayload = req.body;

    console.log("📅 Cal.com webhook received:", {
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
    console.error("❌ Error processing Cal.com webhook:", error);
    res.status(500).json({
      success: false,
      message: "Failed to process Cal.com webhook",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get bookings for a specific contact
router.get("/bookings/contact/:contactId", async (req, res) => {
  try {
    const { contactId } = req.params;
    const bookings = await calService.getContactBookings(contactId);

    res.status(200).json({
      success: true,
      data: bookings,
    });
  } catch (error) {
    console.error("❌ Error fetching contact bookings:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get upcoming bookings
router.get("/bookings/upcoming", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const bookings = await calService.getUpcomingBookings(limit);

    res.status(200).json({
      success: true,
      data: bookings,
    });
  } catch (error) {
    console.error("❌ Error fetching upcoming bookings:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get booking statistics
router.get("/bookings/stats", async (req, res) => {
  try {
    const stats = await calService.getBookingStats();

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error("❌ Error fetching booking stats:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get meeting types
router.get("/meeting-types", async (req, res) => {
  try {
    const meetingTypes = await calService.getMeetingTypes();

    res.status(200).json({
      success: true,
      data: meetingTypes,
    });
  } catch (error) {
    console.error("❌ Error fetching meeting types:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

export default router;
