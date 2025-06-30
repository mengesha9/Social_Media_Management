import {
  db,
  calBookingsTable,
  calWebhookLogsTable,
  crmContactsTable,
  eq,
  and,
  desc,
  gt,
} from "@squib/db";
import HubSpotService from "../hubspot/hubspot-service";

export interface CalWebhookPayload {
  triggerEvent: string;
  createdAt: string;
  payload: any;
}

export interface CalBookingPayload {
  id: number;
  uid: string;
  eventTypeId?: number;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  attendees: Array<{
    email: string;
    name: string;
    timeZone: string;
    locale?: string;
  }>;
  user: {
    id: number;
    name: string;
    email: string;
    timeZone: string;
  };
  location?: string;
  meetingUrl?: string;
  status: string;
  metadata?: Record<string, any>;
  responses?: Record<string, any>;
}

export class CalService {
  private hubspotService: HubSpotService;

  constructor() {
    this.hubspotService = new HubSpotService();
  }

  // Processes Cal.com webhook events by logging and handling booking operations, creating or updating contacts
  // and returning processing results.
  async processWebhook(webhookData: CalWebhookPayload) {
    console.log("🗓️ Processing Cal.com webhook:", webhookData.triggerEvent);

    // Log the webhook for debugging
    const [webhookLog] = await db
      .insert(calWebhookLogsTable)
      .values({
        eventType: webhookData.triggerEvent,
        bookingId:
          webhookData.payload?.uid || webhookData.payload?.id?.toString(),
        payload: webhookData,
        processedSuccessfully: "pending",
      })
      .returning();

    try {
      const result = await this.handleBookingEvent(webhookData);

      // Update webhook log with success
      await db
        .update(calWebhookLogsTable)
        .set({
          processedSuccessfully: "success",
        })
        .where(eq(calWebhookLogsTable.id, webhookLog.id));

      return result;
    } catch (error) {
      console.error("❌ Error processing Cal.com webhook:", error);

      // Update webhook log with error
      await db
        .update(calWebhookLogsTable)
        .set({
          processedSuccessfully: "failed",
          errorMessage:
            error instanceof Error ? error.message : "Unknown error",
        })
        .where(eq(calWebhookLogsTable.id, webhookLog.id));

      throw error;
    }
  }

  // Handles booking events by creating/updating HubSpot contacts, adding notes, and storing booking data locally,
  // returning comprehensive booking processing results.
  private async handleBookingEvent(webhookData: CalWebhookPayload) {
    const { triggerEvent, payload } = webhookData;
    const booking = payload as CalBookingPayload;

    // Map Cal.com event types to our booking status
    const statusMap: Record<string, string> = {
      BOOKING_CREATED: "created",
      BOOKING_CONFIRMED: "confirmed",
      BOOKING_CANCELLED: "canceled",
      BOOKING_REJECTED: "rejected",
      BOOKING_RESCHEDULED: "rescheduled",
    };

    const bookingStatus = statusMap[triggerEvent] || "created";

    // Get attendee information
    const attendeeEmail = booking.attendees?.[0]?.email;
    if (!attendeeEmail) {
      throw new Error("No attendee email found in booking");
    }

    const attendeeName = booking.attendees[0].name;
    const attendeePhone = booking.responses?.phone || null;

    console.log(
      `🔍 Processing booking for ${attendeeEmail} - Status: ${bookingStatus}`
    );

    // Step 1: Search HubSpot for existing contact
    let hubspotContact =
      await this.hubspotService.findContactByEmail(attendeeEmail);
    let hubspotContactId: string;

    if (!hubspotContact) {
      // Step 2: Create new contact in HubSpot
      console.log(`📧 Creating new HubSpot contact for ${attendeeEmail}`);

      const contactData = {
        properties: {
          email: attendeeEmail,
          firstname: attendeeName?.split(" ")[0] || undefined,
          lastname: attendeeName?.split(" ").slice(1).join(" ") || undefined,
          phone: attendeePhone || undefined,
          lifecyclestage: this.mapBookingToLifecycleStage(
            booking.title,
            bookingStatus
          ),
          hs_lead_status: "NEW",
        },
      };

      hubspotContact = await this.hubspotService.createContact(contactData);
      hubspotContactId = hubspotContact.id;
      console.log(`✅ Created HubSpot contact with ID: ${hubspotContactId}`);
    } else {
      // Step 3: Update existing HubSpot contact
      hubspotContactId = hubspotContact.id;
      console.log(
        `🔄 Found existing HubSpot contact with ID: ${hubspotContactId}`
      );

      const updateData: any = {};

      // Update lifecycle stage based on booking type and status
      const newLifecycleStage = this.mapBookingToLifecycleStage(
        booking.title,
        bookingStatus
      );
      if (newLifecycleStage !== hubspotContact.properties.lifecyclestage) {
        updateData.lifecyclestage = newLifecycleStage;
      }

      // Update phone if we have it and HubSpot doesn't
      if (attendeePhone && !hubspotContact.properties.phone) {
        updateData.phone = attendeePhone;
      }

      // Update name fields if missing
      if (!hubspotContact.properties.firstname && attendeeName?.split(" ")[0]) {
        updateData.firstname = attendeeName.split(" ")[0];
      }
      if (
        !hubspotContact.properties.lastname &&
        attendeeName?.split(" ").slice(1).join(" ")
      ) {
        updateData.lastname = attendeeName.split(" ").slice(1).join(" ");
      }

      if (Object.keys(updateData).length > 0) {
        await this.hubspotService.updateContact(hubspotContactId, updateData);
        console.log(`🔄 Updated HubSpot contact with:`, updateData);
      }
    }

    // Step 4: Add booking activity note to HubSpot
    const noteContent = this.formatBookingNoteForHubSpot(
      booking,
      bookingStatus
    );
    await this.hubspotService.addNoteToContact(hubspotContactId, noteContent);
    console.log(`📝 Added booking note to HubSpot contact`);

    // Step 5: Find or create local contact with HubSpot ID
    let localContact = await db
      .select()
      .from(crmContactsTable)
      .where(eq(crmContactsTable.hubspotId, hubspotContactId))
      .limit(1);

    let contactId: string;

    if (localContact.length === 0) {
      // Create local contact with HubSpot ID
      console.log(
        `💾 Creating local contact linked to HubSpot ID: ${hubspotContactId}`
      );
      const [newContact] = await db
        .insert(crmContactsTable)
        .values({
          hubspotId: hubspotContactId,
          email: attendeeEmail,
          firstName: attendeeName?.split(" ")[0] || null,
          lastName: attendeeName?.split(" ").slice(1).join(" ") || null,
          phone: attendeePhone,
          lifecycleStage: this.mapBookingToLocalLifecycleStage(
            booking.title,
            bookingStatus
          ),
          leadSource: "cal_booking",
          lastSyncedAt: new Date(),
        })
        .returning();

      contactId = newContact.id;
    } else {
      contactId = localContact[0].id;

      // Update local contact if needed
      const updateData: any = {};
      if (attendeePhone && !localContact[0].phone) {
        updateData.phone = attendeePhone;
      }

      const newLocalLifecycleStage = this.mapBookingToLocalLifecycleStage(
        booking.title,
        bookingStatus
      );
      if (newLocalLifecycleStage !== localContact[0].lifecycleStage) {
        updateData.lifecycleStage = newLocalLifecycleStage;
      }

      if (Object.keys(updateData).length > 0) {
        updateData.lastSyncedAt = new Date();
        updateData.updatedAt = new Date();

        await db
          .update(crmContactsTable)
          .set(updateData)
          .where(eq(crmContactsTable.id, contactId));

        console.log(`🔄 Updated local contact with:`, updateData);
      }
    }

    // Step 6: Handle booking record (simplified - just track essential data)
    const existingBooking = await db
      .select()
      .from(calBookingsTable)
      .where(eq(calBookingsTable.calBookingId, booking.uid))
      .limit(1);

    const bookingData = {
      calBookingId: booking.uid,
      calEventTypeId: booking.eventTypeId?.toString(),
      calUserId: booking.user.id.toString(),
      contactId,
      contactEmail: attendeeEmail,
      hubspotContactId,
      title: booking.title,
      description: booking.description,
      status: bookingStatus as
        | "created"
        | "confirmed"
        | "canceled"
        | "rejected"
        | "rescheduled",
      startTime: new Date(booking.startTime),
      endTime: new Date(booking.endTime),
      duration: this.calculateDuration(booking.startTime, booking.endTime),
      timeZone: booking.user.timeZone,
      attendeeName: attendeeName,
      attendeeEmail: attendeeEmail,
      attendeePhone: attendeePhone,
      attendeeTimeZone: booking.attendees[0].timeZone,
      location: booking.location,
      meetingUrl: booking.meetingUrl,
      calMetadata: webhookData,
    };

    let result;
    if (existingBooking.length > 0) {
      // Update existing booking
      console.log(`📝 Updating existing booking ${booking.uid}`);

      const updateData: any = {
        ...bookingData,
        updatedAt: new Date(),
      };

      // Add status-specific timestamps
      if (bookingStatus === "canceled") {
        updateData.canceledAt = new Date();
      } else if (bookingStatus === "rescheduled") {
        updateData.rescheduledAt = new Date();
      } else if (bookingStatus === "completed") {
        updateData.completedAt = new Date();
      }

      [result] = await db
        .update(calBookingsTable)
        .set(updateData)
        .where(eq(calBookingsTable.calBookingId, booking.uid))
        .returning();
    } else {
      // Create new booking
      console.log(`✨ Creating new booking ${booking.uid}`);
      [result] = await db
        .insert(calBookingsTable)
        .values(bookingData)
        .returning();
    }

    return {
      success: true,
      bookingId: result.id,
      calBookingId: result.calBookingId,
      status: result.status,
      contactId: result.contactId,
      hubspotContactId,
      message: `Booking ${existingBooking.length > 0 ? "updated" : "created"} successfully and synced with HubSpot`,
    };
  }

  // Maps booking event types and titles to HubSpot lifecycle stages, determining lead qualification based on meeting type and status.
  private mapBookingToLifecycleStage(
    bookingTitle: string,
    bookingStatus: string
  ): string {
    // For non-confirmed bookings, default to lead
    if (bookingStatus !== "confirmed" && bookingStatus !== "rescheduled") {
      return "lead";
    }

    // Detect meeting type from title (case insensitive)
    const title = bookingTitle.toLowerCase();

    if (title.includes("demo")) {
      return "1097722021"; // Demo stage ID
    } else if (
      title.includes("chat with founders") ||
      title.includes("founder") ||
      title.includes("founders") ||
      title.includes("Founders")
    ) {
      return "1097822116"; // Networking stage ID
    } else if (title.includes("discovery") || title.includes("Discovery")) {
      return "1097722023"; // Discovery stage ID
    } else if (title.includes("hiring") || title.includes("interview")) {
      return "1097746465"; // Hiring stage ID
    } else {
      // fallback to Demo stage
      return "1097722021"; // Demo stage ID
    }
  }

  // Maps booking information to local lifecycle stage classifications for internal tracking and analytics purposes.
  private mapBookingToLocalLifecycleStage(
    bookingTitle: string,
    bookingStatus: string
  ):
    | "lead"
    | "demo"
    | "customer"
    | "other"
    | "future"
    | "networking"
    | "internal"
    | "hiring"
    | "quickchat"
    | "discover"
    | "catchall" {
    // For non-confirmed bookings, default to lead
    if (bookingStatus !== "confirmed" && bookingStatus !== "rescheduled") {
      return "lead";
    }

    // Detect meeting type from title (case insensitive)
    const title = bookingTitle.toLowerCase();

    if (title.includes("demo")) {
      return "demo";
    } else if (
      title.includes("chat with founders") ||
      title.includes("founder")
    ) {
      return "networking"; // Using networking for collective founder chats
    } else if (title.includes("discovery") || title.includes("discover")) {
      return "discover";
    } else if (title.includes("hiring") || title.includes("interview")) {
      return "hiring";
    } else {
      // Default to demo for confirmed bookings that don't match specific patterns
      return "demo";
    }
  }

  // Formats booking information into structured notes for HubSpot contact records, including meeting details and participant information.
  private formatBookingNoteForHubSpot(
    booking: CalBookingPayload,
    status: string
  ): string {
    const startTime = new Date(booking.startTime);
    const endTime = new Date(booking.endTime);

    let noteContent = `📅 Cal.com Booking ${status.toUpperCase()}\n\n`;
    noteContent += `Meeting: ${booking.title}\n`;
    noteContent += `Date: ${startTime.toLocaleDateString()} at ${startTime.toLocaleTimeString()}\n`;
    noteContent += `Duration: ${this.calculateDuration(booking.startTime, booking.endTime)} minutes\n`;

    if (booking.description) {
      noteContent += `Description: ${booking.description}\n`;
    }

    if (booking.location) {
      noteContent += `Location: ${booking.location}\n`;
    }

    if (booking.meetingUrl) {
      noteContent += `Meeting URL: ${booking.meetingUrl}\n`;
    }

    noteContent += `\nBooking ID: ${booking.uid}`;

    return noteContent;
  }

  // Calculates meeting duration from start and end times, returning formatted duration string for display purposes.
  private calculateDuration(startTime: string, endTime: string): string {
    const start = new Date(startTime);
    const end = new Date(endTime);
    const durationMinutes = Math.round(
      (end.getTime() - start.getTime()) / (1000 * 60)
    );
    return durationMinutes.toString();
  }

  // Retrieves all bookings associated with a specific contact from local database, returning booking history and details.
  async getContactBookings(contactId: string) {
    const bookings = await db
      .select()
      .from(calBookingsTable)
      .where(eq(calBookingsTable.contactId, contactId))
      .orderBy(desc(calBookingsTable.startTime));

    return bookings;
  }

  // Fetches upcoming bookings from local database with optional limit, returning future scheduled meetings sorted by date.
  async getUpcomingBookings(limit: number = 10) {
    const now = new Date();
    const bookings = await db
      .select({
        booking: calBookingsTable,
        contact: crmContactsTable,
      })
      .from(calBookingsTable)
      .leftJoin(
        crmContactsTable,
        eq(calBookingsTable.contactId, crmContactsTable.id)
      )
      .where(
        and(
          eq(calBookingsTable.status, "confirmed"),
          gt(calBookingsTable.startTime, now)
        )
      )
      .orderBy(calBookingsTable.startTime)
      .limit(limit);

    return bookings;
  }

  // Generates booking statistics including total counts, status distribution, and performance metrics from local booking data.
  async getBookingStats() {
    // Get total bookings
    const totalBookings = await db.select().from(calBookingsTable);

    // Get confirmed bookings
    const confirmedBookings = await db
      .select()
      .from(calBookingsTable)
      .where(eq(calBookingsTable.status, "confirmed"));

    // Get canceled bookings
    const canceledBookings = await db
      .select()
      .from(calBookingsTable)
      .where(eq(calBookingsTable.status, "canceled"));

    // Get rescheduled bookings
    const rescheduledBookings = await db
      .select()
      .from(calBookingsTable)
      .where(eq(calBookingsTable.status, "rescheduled"));

    // Get upcoming bookings (confirmed and in the future)
    const now = new Date();
    const upcomingBookings = await db
      .select()
      .from(calBookingsTable)
      .where(
        and(
          eq(calBookingsTable.status, "confirmed"),
          // Use gt for greater than comparison
          gt(calBookingsTable.startTime, now)
        )
      );

    return {
      total_bookings: totalBookings.length,
      confirmed_bookings: confirmedBookings.length,
      canceled_bookings: canceledBookings.length,
      rescheduled_bookings: rescheduledBookings.length,
      upcoming_bookings: upcomingBookings.length,
    };
  }

  // Retrieves available meeting types from Cal.com configuration, returning bookable event types with their settings and availability.
  async getMeetingTypes() {
    const bookings = await db
      .select({
        title: calBookingsTable.title,
      })
      .from(calBookingsTable)
      .where(eq(calBookingsTable.status, "confirmed"));

    // Extract meeting types from titles
    const meetingTypeCounts = new Map<string, number>();

    bookings.forEach((booking) => {
      const title = booking.title.toLowerCase();
      let meetingType = "other";

      if (title.includes("demo")) {
        meetingType = "demo";
      } else if (
        title.includes("founder") ||
        title.includes("chat with founders")
      ) {
        meetingType = "founder chat";
      } else if (title.includes("discovery") || title.includes("discover")) {
        meetingType = "discovery";
      } else if (title.includes("networking")) {
        meetingType = "networking";
      } else if (title.includes("quickchat") || title.includes("quick chat")) {
        meetingType = "quickchat";
      } else if (title.includes("interview") || title.includes("hiring")) {
        meetingType = "interview";
      }

      meetingTypeCounts.set(
        meetingType,
        (meetingTypeCounts.get(meetingType) || 0) + 1
      );
    });

    // Convert to array format
    return Array.from(meetingTypeCounts.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count); // Sort by count descending
  }
}
