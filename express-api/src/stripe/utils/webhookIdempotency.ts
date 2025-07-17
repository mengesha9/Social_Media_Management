import { db, eq, lt } from "@squib/db"
import { webhookEventsTable } from "@squib/db"

export async function isEventProcessed(eventId: string): Promise<boolean> {
  try {
    const existingEvent = await db.query.webhookEventsTable.findFirst({
      where: eq(webhookEventsTable.eventId, eventId),
    })
    
    return !!existingEvent
  } catch (error) {
    console.error("Error checking webhook event:", error)
    // If we can't check, assume it's not processed to avoid skipping events
    return false
  }
}

export async function markEventAsProcessed(
  eventId: string, 
  eventType: string,
  status: "processed" | "failed" = "processed",
  error?: string
): Promise<void> {
  try {
    await db.insert(webhookEventsTable).values({
      eventId,
      eventType,
      status,
      error,
    }).onConflictDoNothing()
  } catch (error) {
    console.error("Error marking webhook event as processed:", error)
    // Don't throw - we don't want to fail the webhook if we can't record it
  }
}

export async function cleanupOldEvents(daysToKeep: number = 30): Promise<void> {
  try {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep)
    
    await db
      .delete(webhookEventsTable)
      .where(lt(webhookEventsTable.processedAt, cutoffDate))
    
    console.log(`Cleaned up webhook events older than ${daysToKeep} days`)
  } catch (error) {
    console.error("Error cleaning up old webhook events:", error)
  }
}