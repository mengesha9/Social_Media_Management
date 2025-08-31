import { db, meetingsTable, firefliesUsersTable, usersTable } from "@squib/db";
import { eq, or } from "drizzle-orm";
import { FirefliesData } from "../prompts/basePrompt";
import logger from "@squib/logger";

export class MeetingStorageService {
  /**
   * Store or update a meeting from Fireflies data
   */
  async storeMeeting(firefliesData: FirefliesData): Promise<string> {
    try {
      const meetingData = await this.extractMeetingData(firefliesData);
      
      // Check if meeting already exists
      const existingMeeting = await db.query.meetingsTable.findFirst({
        where: eq(meetingsTable.meetingId, meetingData.meetingId),
      });

      if (existingMeeting) {
        // Update existing meeting
        await db
          .update(meetingsTable)
          .set({
            ...meetingData,
            updatedAt: new Date(),
          })
          .where(eq(meetingsTable.id, existingMeeting.id));
        
        logger.info(`Updated existing meeting ${meetingData.meetingId}`);
        return existingMeeting.id;
      } else {
        // Create new meeting
        const result = await db
          .insert(meetingsTable)
          .values(meetingData)
          .returning();
        
        logger.info(`Created new meeting ${meetingData.meetingId}`);
        return result[0].id;
      }
    } catch (error) {
      logger.error("Error storing meeting:", error);
      throw error;
    }
  }

  /**
   * Extract meeting data from Fireflies format
   */
  private async extractMeetingData(firefliesData: FirefliesData) {
    const transcript = firefliesData.transcript;
    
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
          // If no user found in main table, try the Fireflies users table
          const firefliesUser = await db.query.firefliesUsersTable.findFirst({
            where: or(...participantEmails.map(email => eq(firefliesUsersTable.email, email))),
          });
          
          if (firefliesUser) {
            userId = firefliesUser.userId;
          }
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
      date: new Date(transcript.date).toISOString().split('T')[0], // Convert to date string
      participantEmails: participantEmails,
      userId: userId,
    };
  }
}