import { db, meetingsTable, usersTable } from "@squib/db";
import { eq, or } from "@squib/db";
import { MeetingData } from "../prompts/basePrompt";
import logger from "@squib/logger";

export class MeetingStorageService {
  /**
   * Store or update a meeting from meeting data
   */
  async storeMeeting(meetingData: MeetingData): Promise<string> {
    try {
      const extractedData = await this.extractMeetingData(meetingData);
      
      // Check if meeting already exists
      const existingMeeting = await db.query.meetingsTable.findFirst({
        where: eq(meetingsTable.meetingId, extractedData.meetingId),
      });

      if (existingMeeting) {
        // Update existing meeting
        await db
          .update(meetingsTable)
          .set({
            ...extractedData,
            updatedAt: new Date(),
          })
          .where(eq(meetingsTable.id, existingMeeting.id));
        
        logger.info(`Updated existing meeting ${extractedData.meetingId}`);
        return existingMeeting.id;
      } else {
        // Create new meeting
        const result = await db
          .insert(meetingsTable)
          .values(extractedData)
          .returning();
        
        logger.info(`Created new meeting ${extractedData.meetingId}`);
        return result[0].id;
      }
    } catch (error) {
      logger.error("Error storing meeting:", error);
      throw error;
    }
  }

  /**
   * Extract meeting data from meeting format
   */
  private async extractMeetingData(meetingData: MeetingData) {
    const transcript = meetingData.transcript;
    
    // Extract participant emails
    let participantEmails: string[] = [];
    
    // Add host and organizer if available
    if (transcript.host_email) {
      participantEmails.push(transcript.host_email);
    }
    if (transcript.organizer_email && transcript.organizer_email !== transcript.host_email) {
      participantEmails.push(transcript.organizer_email);
    }
    
    // Add participants from the participants array
    if (Array.isArray(transcript.participants)) {
      transcript.participants.forEach(participant => {
        if (typeof participant === "string") {
          // Split by comma in case multiple emails are in one string
          participant.split(",").forEach(email => {
            const trimmedEmail = email.trim();
            if (trimmedEmail && !participantEmails.includes(trimmedEmail)) {
              participantEmails.push(trimmedEmail);
            }
          });
        }
      });
    }

    // Try to find a user ID by matching participant emails with users in our database
    let userId: string | null = null;
    
    if (participantEmails.length > 0) {
      try {
        // First, try to find a user by email in the main users table
        const user = await db.query.usersTable.findFirst({
          where: or(...participantEmails.map(email => eq(usersTable.email, email))),
        });
        
        if (user) {
          userId = user.id;
        } else {
          // No user found for this meeting
        }
      } catch (error) {
        logger.warn("Failed to find user ID for meeting participants:", error);
      }
    }
    
    return {
      meetingId: transcript.id,
      transcriptId: transcript.id,
      meetingTitle: transcript.title || "Untitled Meeting",
      meetingLink: transcript.meeting_link || null,
      transcriptUrl: transcript.transcript_url || null,
      duration: transcript.duration || 0,
      date: new Date(transcript.date), // Convert to Date object
      participantEmails: participantEmails,
      userId: userId,
    };
  }
}