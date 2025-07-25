import { db, sql } from "@squib/db"
import logger from "@squib/logger"

interface EmailJob extends Record<string, unknown> {
  id: string
  emailType: string
  recipient: string
  data: any
  attempts: number
  maxAttempts: number
  nextRetryAt: Date
  error?: string
}

export class EmailRetryQueue {
  private static readonly MAX_ATTEMPTS = 3
  private static readonly RETRY_DELAYS = [
    5 * 60 * 1000,    // 5 minutes
    30 * 60 * 1000,   // 30 minutes
    2 * 60 * 60 * 1000 // 2 hours
  ]

  /**
   * Add a failed email to the retry queue
   */
  static async enqueue(
    emailType: string,
    recipient: string,
    data: any,
    error: string
  ): Promise<void> {
    try {
      const nextRetryAt = new Date(Date.now() + this.RETRY_DELAYS[0])
      
      await db.execute(sql`
        INSERT INTO email_retry_queue (
          email_type, recipient, data, attempts, max_attempts, 
          next_retry_at, last_error, created_at
        ) VALUES (
          ${emailType}, ${recipient}, ${JSON.stringify(data)}, 
          0, ${this.MAX_ATTEMPTS}, ${nextRetryAt}, ${error}, NOW()
        )
      `)
      
      logger.info(`[EmailRetryQueue] Enqueued ${emailType} email for ${recipient}`)
    } catch (err) {
      logger.error("[EmailRetryQueue] Failed to enqueue email:", err)
    }
  }

  /**
   * Process emails that are ready for retry
   */
  static async processRetryQueue(
    sendFunction: (job: EmailJob) => Promise<boolean>
  ): Promise<{ processed: number; successful: number; failed: number }> {
    try {
      // Get emails ready for retry
      const jobs = await db.execute<EmailJob>(sql`
        SELECT * FROM email_retry_queue
        WHERE next_retry_at <= NOW()
        AND attempts < max_attempts
        AND status = 'pending'
        ORDER BY next_retry_at
        LIMIT 50
        FOR UPDATE SKIP LOCKED
      `)
      
      let successful = 0
      let failed = 0
      
      for (const job of jobs) {
        try {
          // Update status to processing
          await db.execute(sql`
            UPDATE email_retry_queue
            SET status = 'processing', attempts = attempts + 1
            WHERE id = ${job.id}
          `)
          
          // Try to send the email
          const success = await sendFunction(job)
          
          if (success) {
            // Mark as completed
            await db.execute(sql`
              UPDATE email_retry_queue
              SET status = 'completed', completed_at = NOW()
              WHERE id = ${job.id}
            `)
            successful++
            logger.info(`[EmailRetryQueue] Successfully sent ${job.emailType} to ${job.recipient}`)
          } else {
            // Calculate next retry time
            const attemptIndex = Math.min(job.attempts, this.RETRY_DELAYS.length - 1)
            const nextRetryAt = new Date(Date.now() + this.RETRY_DELAYS[attemptIndex])
            
            if (job.attempts >= this.MAX_ATTEMPTS) {
              // Max attempts reached, mark as failed
              await db.execute(sql`
                UPDATE email_retry_queue
                SET status = 'failed', failed_at = NOW()
                WHERE id = ${job.id}
              `)
              logger.error(`[EmailRetryQueue] Max attempts reached for ${job.emailType} to ${job.recipient}`)
            } else {
              // Schedule next retry
              await db.execute(sql`
                UPDATE email_retry_queue
                SET status = 'pending', next_retry_at = ${nextRetryAt}
                WHERE id = ${job.id}
              `)
            }
            failed++
          }
        } catch (error) {
          failed++
          logger.error(`[EmailRetryQueue] Error processing job ${job.id}:`, error)
          
          // Update error status
          await db.execute(sql`
            UPDATE email_retry_queue
            SET status = 'pending', 
                last_error = ${error instanceof Error ? error.message : 'Unknown error'}
            WHERE id = ${job.id}
          `)
        }
      }
      
      return {
        processed: jobs.length,
        successful,
        failed
      }
    } catch (error) {
      logger.error("[EmailRetryQueue] Error processing retry queue:", error)
      return { processed: 0, successful: 0, failed: 0 }
    }
  }

  /**
   * Clean up old completed/failed jobs
   */
  static async cleanup(daysToKeep: number = 30): Promise<number> {
    try {
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep)
      
      const result = await db.execute(sql`
        DELETE FROM email_retry_queue
        WHERE (status = 'completed' OR status = 'failed')
        AND created_at < ${cutoffDate}
      `)
      
      logger.info(`[EmailRetryQueue] Cleaned up ${result.length} old jobs`)
      return result.length
    } catch (error) {
      logger.error("[EmailRetryQueue] Error cleaning up old jobs:", error)
      return 0
    }
  }
}

// Migration to create the retry queue table
export const createRetryQueueTable = `
CREATE TABLE IF NOT EXISTS email_retry_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email_type text NOT NULL,
  recipient text NOT NULL,
  data jsonb NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 3,
  status text NOT NULL DEFAULT 'pending', -- pending, processing, completed, failed
  next_retry_at timestamp NOT NULL,
  last_error text,
  created_at timestamp NOT NULL DEFAULT now(),
  completed_at timestamp,
  failed_at timestamp
);

-- Indexes for efficient queries
CREATE INDEX idx_email_retry_queue_status_next_retry 
ON email_retry_queue(status, next_retry_at) 
WHERE status = 'pending';

CREATE INDEX idx_email_retry_queue_created_at 
ON email_retry_queue(created_at);
`