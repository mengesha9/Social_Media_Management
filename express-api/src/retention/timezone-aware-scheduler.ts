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
        
        const result = await DistributedLock.withLock(
          lockKey,
          async () => {
            return await this.processWeeklyRemindersForTimezone(timezone)
          },
          3600,
          2,
          1000
        )
        
        if (result) {
          totalProcessed += result.processed
          totalSent += result.sent
          totalErrors += result.errors
        } else {
          logger.warn(
            `[TimezoneAwareScheduler] Skipped processing timezone ${timezone} due to lock acquisition failure`
          )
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
    const now = new Date()
    
    // List of timezones to check
    const timezonesToCheck = [
      'America/Los_Angeles',
      'America/Denver', 
      'America/Chicago',
      'America/New_York',
      'America/Toronto',
      'America/Sao_Paulo',
      'Europe/London',
      'Europe/Paris',
      'Europe/Berlin',
      'Asia/Dubai',
      'Asia/Kolkata',
      'Asia/Singapore',
      'Asia/Tokyo',
      'Australia/Sydney',
      'Pacific/Auckland',
      'UTC'
    ]
    
    const targetLocalHour = 9 // 9 AM local time
    
    for (const timezone of timezonesToCheck) {
      try {
        // Get the current time in the timezone
        const formatter = new Intl.DateTimeFormat('en-US', {
          timeZone: timezone,
          hour: 'numeric',
          hour12: false,
          weekday: 'long'
        })
        
        const parts = formatter.formatToParts(now)
        const hour = parseInt(parts.find(p => p.type === 'hour')?.value || '0')
        const weekday = parts.find(p => p.type === 'weekday')?.value
        
        // Check if it's Sunday 9 AM in this timezone
        if (weekday === 'Sunday' && hour === targetLocalHour) {
          timezones.push(timezone)
        }
      } catch (error) {
        logger.warn(`[TimezoneAwareScheduler] Failed to process timezone ${timezone}:`, error)
      }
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
        const userTimezone = ('metadata' in user && user.metadata && typeof user.metadata === 'object' && 'timezone' in user.metadata && user.metadata.timezone) || 'UTC'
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