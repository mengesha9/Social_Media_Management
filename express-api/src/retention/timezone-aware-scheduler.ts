import { db, sql, usersTable, userMetadataTable, eq, and, gte, lte } from "@squib/db"
import logger from "@squib/logger"
import { sendWeeklySchedulingReminder } from "./sendWeeklySchedulingReminder"
import { DistributedLock } from "./distributed-lock"

interface UserWithTimezone {
  id: string
  email: string
  timezone?: string
  plan: string
  trialEndsAt: Date | null
}

export class TimezoneAwareScheduler {
  /**
   * Check and send weekly reminders for users in their local Sunday
   * This should be called every hour
   */
  static async checkWeeklyRemindersForCurrentHour(): Promise<{
    success: boolean
    processed: number
    sent: number
    errors: number
  }> {
    try {
      // Get current UTC hour
      const now = new Date()
      const currentUTCHour = now.getUTCHours()
      
      // For each timezone, calculate if it's Sunday morning (9 AM local time)
      const timezonesToProcess = this.getTimezonesWhereSundayMorning(currentUTCHour)
      
      logger.info(`[TimezoneAwareScheduler] Processing ${timezonesToProcess.length} timezones for Sunday reminders`)
      
      let totalProcessed = 0
      let totalSent = 0
      let totalErrors = 0
      
      for (const timezone of timezonesToProcess) {
        // Use distributed lock to prevent multiple schedulers processing same timezone
        const lockKey = `weekly-reminder-${timezone}-${now.toISOString().split('T')[0]}`
        
        const result = await DistributedLock.withLock(lockKey, async () => {
          return await this.processWeeklyRemindersForTimezone(timezone)
        }, 3600) // 1 hour lock
        
        if (result) {
          totalProcessed += result.processed
          totalSent += result.sent
          totalErrors += result.errors
        }
      }
      
      return {
        success: true,
        processed: totalProcessed,
        sent: totalSent,
        errors: totalErrors
      }
    } catch (error) {
      logger.error("[TimezoneAwareScheduler] Error in checkWeeklyRemindersForCurrentHour:", error)
      return {
        success: false,
        processed: 0,
        sent: 0,
        errors: 1
      }
    }
  }

  /**
   * Get timezones where it's currently Sunday 9 AM
   */
  private static getTimezonesWhereSundayMorning(currentUTCHour: number): string[] {
    const timezones: string[] = []
    
    // Common timezones and their UTC offsets
    const timezoneOffsets = {
      'America/Los_Angeles': -8,
      'America/Denver': -7,
      'America/Chicago': -6,
      'America/New_York': -5,
      'America/Toronto': -5,
      'America/Sao_Paulo': -3,
      'Europe/London': 0,
      'Europe/Paris': 1,
      'Europe/Berlin': 1,
      'Asia/Dubai': 4,
      'Asia/Kolkata': 5.5,
      'Asia/Singapore': 8,
      'Asia/Tokyo': 9,
      'Australia/Sydney': 11,
      'Pacific/Auckland': 13,
    }
    
    const targetLocalHour = 9 // 9 AM local time
    
    for (const [timezone, offset] of Object.entries(timezoneOffsets)) {
      // Calculate what hour it is in this timezone
      let localHour = (currentUTCHour + offset) % 24
      if (localHour < 0) localHour += 24
      
      // Check if it's Sunday (need to calculate day of week for each timezone)
      const localDate = new Date()
      localDate.setUTCHours(localDate.getUTCHours() + offset)
      const localDayOfWeek = localDate.getUTCDay()
      
      if (localDayOfWeek === 0 && Math.floor(localHour) === targetLocalHour) {
        timezones.push(timezone)
      }
    }
    
    // Also add UTC as default for users without timezone
    const utcDate = new Date()
    if (utcDate.getUTCDay() === 0 && currentUTCHour === targetLocalHour) {
      timezones.push('UTC')
    }
    
    return timezones
  }

  /**
   * Process weekly reminders for users in a specific timezone
   */
  private static async processWeeklyRemindersForTimezone(timezone: string): Promise<{
    processed: number
    sent: number
    errors: number
  }> {
    try {
      // Get active users in this timezone by joining with userMetadataTable
      const users = await db.query.usersTable.findMany({
        where: and(
          sql`${usersTable.plan} != 'free' OR (${usersTable.trialEndsAt} IS NOT NULL AND ${usersTable.trialEndsAt} > NOW())`
        ),
        with: {
          metadata: true
        }
      })
      
      // Filter users by timezone from metadata
      const filteredUsers = users.filter(user => {
        const userTimezone = user.metadata?.timezone || 'UTC'
        return userTimezone === timezone || (userTimezone === null && timezone === 'UTC')
      })
      
      logger.info(`[TimezoneAwareScheduler] Found ${filteredUsers.length} active users in timezone ${timezone}`)
      
      let sent = 0
      let errors = 0
      
      // Process in batches to avoid overwhelming the email service
      const BATCH_SIZE = 50
      for (let i = 0; i < filteredUsers.length; i += BATCH_SIZE) {
        const batch = filteredUsers.slice(i, i + BATCH_SIZE)
        
        const results = await Promise.allSettled(
          batch.map(user => sendWeeklySchedulingReminder(user.id))
        )
        
        for (const result of results) {
          if (result.status === 'fulfilled' && result.value.success) {
            sent++
          } else {
            errors++
          }
        }
        
        // Rate limiting between batches
        if (i + BATCH_SIZE < filteredUsers.length) {
          await new Promise(resolve => setTimeout(resolve, 2000))
        }
      }
      
      return {
        processed: filteredUsers.length,
        sent,
        errors
      }
    } catch (error) {
      logger.error(`[TimezoneAwareScheduler] Error processing timezone ${timezone}:`, error)
      return {
        processed: 0,
        sent: 0,
        errors: 1
      }
    }
  }

  /**
   * Migrate existing scheduler to use timezone-aware processing
   */
  static async runLegacyCheck(): Promise<void> {
    // This maintains backward compatibility for users without timezone data
    // It runs at UTC Sunday 9 AM for all users without timezone
    const now = new Date()
    if (now.getUTCDay() === 0 && now.getUTCHours() === 9) {
      await this.processWeeklyRemindersForTimezone('UTC')
    }
  }
}