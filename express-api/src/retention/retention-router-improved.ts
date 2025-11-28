import { Router } from "express"
import { checkAndSendRetentionEmails } from "./sendRetentionEmails"
import { sendWeeklySchedulingReminder } from "./sendWeeklySchedulingReminder"
import { checkAndSendPostApprovalReminders } from "./sendPostApprovalReminderEmail"
import { TimezoneAwareScheduler } from "./timezone-aware-scheduler"
import { DistributedLock } from "./distributed-lock"
import { db, eq, and, usersTable, sql, ne } from "@squib/db"
import logger from "@squib/logger"
import { emailTestRateLimiter, emailBulkRateLimiter } from "./rate-limiter"

const retentionRouter = Router()

// Health check endpoint
retentionRouter.get("/health", (req, res) => {
  res.json({ status: "ok", service: "retention-emails" })
})

// Scheduled endpoint - called by the Go scheduler every hour
retentionRouter.post("/scheduled-check", async (req, res) => {
  try {
    logger.info("[retention-router] Scheduled retention email check started")
    
    const results = {
      retention: { totalUsers: 0, successCount: 0, errorCount: 0 },
      postApproval: { totalUsers: 0, successCount: 0, errorCount: 0 },
      weekly: { totalUsers: 0, successCount: 0, errorCount: 0 },
      locked: [] as string[],
    }
    
    // Use distributed locks to prevent duplicate processing
    const timestamp = new Date().toISOString().split('T')[0] // Daily lock
    
    // 1. Process regular retention emails (no agent after 5 days, draft incomplete after 3 days)
    const retentionLock = await DistributedLock.acquire(`retention-emails-${timestamp}`, {
      ttlSeconds: 3600,
      autoRelease: false,
      maxRetries: 2,
      retryDelayMs: 1000,
    })
    if (retentionLock.acquired) {
      try {
        const retentionResult = await checkAndSendRetentionEmails(false) // Normal mode, not forced
        if (retentionResult.success) {
          results.retention = {
            totalUsers: retentionResult.totalUsers || 0,
            successCount: retentionResult.successCount || 0,
            errorCount: retentionResult.errorCount || 0,
          }
        }
      } finally {
        await DistributedLock.release(`retention-emails-${timestamp}`)
      }
    } else {
      results.locked.push("retention-emails")
      logger.info("[retention-router] Retention emails already being processed by another instance")
    }
    
    // 2. Process post approval reminders
    const approvalLock = await DistributedLock.acquire(`post-approval-${timestamp}`, {
      ttlSeconds: 3600,
      autoRelease: false,
      maxRetries: 2,
      retryDelayMs: 1000,
    })
    if (approvalLock.acquired) {
      try {
        const postApprovalResult = await checkAndSendPostApprovalReminders()
        if (postApprovalResult.success) {
          results.postApproval = {
            totalUsers: postApprovalResult.usersProcessed || 0,
            successCount: postApprovalResult.emailsSent || 0,
            errorCount: 0,
          }
        }
      } finally {
        await DistributedLock.release(`post-approval-${timestamp}`)
      }
    } else {
      results.locked.push("post-approval")
      logger.info("[retention-router] Post approval reminders already being processed by another instance")
    }
    
    // 3. Process timezone-aware weekly reminders
    const weeklyResult = await TimezoneAwareScheduler.checkWeeklyRemindersForCurrentHour()
    results.weekly = {
      totalUsers: weeklyResult.processed,
      successCount: weeklyResult.sent,
      errorCount: weeklyResult.errors,
    }
    
    const totalEmailsSent = results.retention.successCount + results.postApproval.successCount + results.weekly.successCount
    const totalErrors = results.retention.errorCount + results.postApproval.errorCount + results.weekly.errorCount
    
    logger.info(`[retention-router] Scheduled check completed. Total emails sent: ${totalEmailsSent}, Total errors: ${totalErrors}`)
    
    res.json({
      success: true,
      message: `Scheduled check completed. Total emails sent: ${totalEmailsSent}`,
      retention: results.retention,
      postApproval: results.postApproval,
      weekly: results.weekly,
      locked: results.locked,
      totalEmailsSent,
      totalErrors,
    })
  } catch (error) {
    logger.error("[retention-router] Scheduled check error:", error)
    res.status(500).json({
      success: false,
      error: "Failed to process scheduled retention email check",
    })
  }
})

// Manual trigger endpoint for testing with email validation
retentionRouter.post("/test/:emailType/:userId", async (req, res) => {
  try {
    const { emailType, userId } = req.params
    const { force = false } = req.body
    
    // Apply rate limiting
    if (!emailTestRateLimiter.isAllowed(userId)) {
      return res.status(429).json({ 
        error: "Too many requests", 
        retryAfter: Math.ceil((emailTestRateLimiter.getResetTime(userId) - Date.now()) / 1000)
      })
    }
    
    // Validate user exists and has valid email
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId)
    })
    
    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }
    
    // Check email preferences
    const emailPrefs = user.emailPreferences as any || { retention: true }
    if (!emailPrefs.retention && !force) {
      return res.status(400).json({ 
        error: "User has opted out of retention emails",
        hint: "Use force=true to override"
      })
    }
    
    // Check for bounced email
    const bounceCheck = await db.execute(sql`
      SELECT COUNT(*) as bounce_count 
      FROM email_bounces 
      WHERE user_id = ${userId} 
      AND bounce_type = 'hard'
      AND bounced_at > NOW() - INTERVAL '30 days'
    `)
    
    if ((bounceCheck[0] as any)?.bounce_count > 0 && !force) {
      return res.status(400).json({ 
        error: "User email has hard bounced recently",
        hint: "Use force=true to override"
      })
    }
    
    let result
    switch (emailType) {
      case 'weekly':
        result = await sendWeeklySchedulingReminder(userId)
        break
      case 'retention':
        result = await checkAndSendRetentionEmails(force)
        break
      case 'approval':
        result = await checkAndSendPostApprovalReminders()
        break
      default:
        return res.status(400).json({ error: "Invalid email type" })
    }
    
    res.json({ 
      success: true, 
      message: `Test ${emailType} email processed`,
      result 
    })
  } catch (error) {
    logger.error("[retention-router] Test email error:", error)
    res.status(500).json({ 
      success: false, 
      error: "Failed to send test email" 
    })
  }
})

// Unsubscribe endpoint - redirect to frontend unsubscribe page
retentionRouter.get("/unsubscribe", async (req, res) => {
  try {
    const { userId, email, type = "all" } = req.query
    
    if (!userId || !email) {
      return res.status(400).send("Missing required parameters")
    }
    
    // Redirect to the frontend unsubscribe page
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
    const unsubscribeUrl = `${appUrl}/unsubscribe?userId=${encodeURIComponent(String(userId))}&email=${encodeURIComponent(String(email))}&type=${encodeURIComponent(String(type))}`
    
    res.redirect(302, unsubscribeUrl)
  } catch (error) {
    logger.error("[retention-router] Unsubscribe redirect error:", error)
    res.status(500).send("Error processing unsubscribe request")
  }
})

// Manual trigger endpoint to check and send all retention emails
retentionRouter.post("/check-and-send", async (req, res) => {
  try {
    logger.info(`[retention-router] Request body:`, req.body)
    const { force = false } = req.body
    
    // Apply stricter rate limiting for bulk operations
    const clientId = req.ip || 'unknown'
    if (!emailBulkRateLimiter.isAllowed(clientId)) {
      return res.status(429).json({ 
        error: "Too many bulk requests", 
        retryAfter: Math.ceil((emailBulkRateLimiter.getResetTime(clientId) - Date.now()) / 1000)
      })
    }
    
    logger.info(`[retention-router] Manual retention email check triggered${force ? ' (FORCE MODE)' : ''} - force=${force}`)
    
    const result = await checkAndSendRetentionEmails(force)
    
    if (result.success) {
      res.json({
        success: true,
        message: `Retention email check completed. Sent ${result.successCount} emails to ${result.totalUsers} users`,
        totalUsers: result.totalUsers,
        successCount: result.successCount,
        errorCount: result.errorCount,
        details: result.details,
      })
    } else {
      res.status(500).json({
        success: false,
        error: result.error || "Failed to check and send retention emails",
      })
    }
  } catch (error) {
    logger.error("[retention-router] Manual check error:", error)
    res.status(500).json({
      success: false,
      error: "Failed to process retention email check",
    })
  }
})

// Analytics endpoint
retentionRouter.get("/analytics", async (req, res) => {
  try {
    const { days = 7 } = req.query
    const since = new Date()
    since.setDate(since.getDate() - Number(days))
    
    const analytics = await db.execute(sql`
      SELECT 
        email_type,
        COUNT(*) as total_sent,
        COUNT(*) FILTER (WHERE success = true) as successful,
        COUNT(*) FILTER (WHERE success = false) as failed,
        DATE(sent_at) as send_date
      FROM retention_emails
      WHERE sent_at >= ${since}
      GROUP BY email_type, DATE(sent_at)
      ORDER BY send_date DESC, email_type
    `)
    
    const bounces = await db.execute(sql`
      SELECT 
        bounce_type,
        COUNT(*) as count
      FROM email_bounces
      WHERE bounced_at >= ${since}
      GROUP BY bounce_type
    `)
    
    res.json({
      success: true,
      period: `Last ${days} days`,
      emails: analytics,
      bounces: bounces,
    })
  } catch (error) {
    logger.error("[retention-router] Analytics error:", error)
    res.status(500).json({ 
      success: false, 
      error: "Failed to fetch analytics" 
    })
  }
})

export default retentionRouter