import { Router } from "express"
import { checkAndSendRetentionEmails } from "./sendRetentionEmails"
import { sendWeeklySchedulingReminder } from "./sendWeeklySchedulingReminder"
import { checkAndSendPostApprovalReminders, sendPostApprovalReminderEmail } from "./sendPostApprovalReminderEmail"
import { TimezoneAwareScheduler } from "./timezone-aware-scheduler"
import { DistributedLock } from "./distributed-lock"
import { db, eq, and, usersTable, agentsTable, actionsTable, sql } from "@squib/db"
import logger from "@squib/logger"
import { formatFirstName } from "../utils/format-name"

const retentionRouter = Router()

// Endpoint to manually trigger retention email check (for testing)
retentionRouter.post("/check-and-send", async (req, res) => {
  try {
    logger.info("[retention-router] Manual retention email check triggered")
    
    const result = await checkAndSendRetentionEmails()
    
    if (result.success) {
      res.json({
        success: true,
        message: `Retention email check completed. Sent ${result.successCount} emails to ${result.totalUsers} users.`,
        details: result,
      })
    } else {
      res.status(500).json({
        success: false,
        error: result.error,
      })
    }
  } catch (error) {
    logger.error("[retention-router] Error:", error)
    res.status(500).json({
      success: false,
      error: "Failed to check and send retention emails",
    })
  }
})

// Scheduled endpoint - called by the Go scheduler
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
    const retentionLock = await DistributedLock.acquire(`retention-emails-${timestamp}`, 3600)
    if (retentionLock.acquired) {
      try {
        const retentionResult = await checkAndSendRetentionEmails()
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
    const approvalLock = await DistributedLock.acquire(`post-approval-${timestamp}`, 3600)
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

// Test endpoint to send weekly reminder to a specific user
retentionRouter.post("/test-weekly-reminder/:userId", async (req, res) => {
  try {
    const { userId } = req.params
    
    logger.info(`[retention-router] Test weekly reminder requested for user ${userId}`)
    
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId)
    })
    
    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }
    
    const result = await sendWeeklySchedulingReminder(userId)
    
    if (result.success) {
      return res.json({ 
        success: true, 
        message: "Test weekly reminder sent successfully" 
      })
    } else {
      return res.status(500).json({ 
        success: false, 
        error: result.error 
      })
    }
  } catch (error) {
    logger.error("[retention-router] Error sending test weekly reminder:", error)
    return res.status(500).json({ 
      success: false, 
      error: "Failed to send test weekly reminder" 
    })
  }
})

// Manual trigger endpoint for testing with email validation
retentionRouter.post("/test/:emailType/:userId", async (req, res) => {
  try {
    const { emailType, userId } = req.params
    const { force = false } = req.body
    
    // Validate user exists and has valid email
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId)
    })
    
    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }
    
    // Check email preferences (skip for testing with force=true)
    const emailPrefs = user.emailPreferences as any || { retention: true }
    if (!emailPrefs.retention && !force) {
      return res.status(400).json({ 
        error: "User has opted out of retention emails",
        hint: "Use force=true to override (test mode only)"
      })
    }
    
    let result
    switch (emailType) {
      case 'weekly':
        result = await sendWeeklySchedulingReminder(userId, force)
        break
      case 'retention':
        // For testing, we'll manually trigger emails regardless of date constraints
        // First, try to send "no agent" email
        const { sendRetentionEmail, sendDraftRetentionEmail } = await import("./sendRetentionEmails")
        
        // Check if user has any agents
        const userAgents = await db.query.agentsTable.findMany({
          where: eq(agentsTable.userId, userId)
        })
        
        if (userAgents.length === 0) {
          // Send "no agent" retention email
          const daysSinceSignup = 5 // Fake 5 days for testing
          result = await sendRetentionEmail({
            userId: user.id,
            email: user.email,
            fullName: formatFirstName(user.fullName),
            daysSinceSignup,
          })
        } else {
          // Find a draft agent or use the first agent
          const draftAgent = userAgents.find(a => a.isDraft) || userAgents[0]
          result = await sendDraftRetentionEmail({
            userId: user.id,
            email: user.email,
            fullName: formatFirstName(user.fullName),
            agentName: draftAgent.name,
            agentId: draftAgent.id,
            daysAgo: 3 // Fake 3 days for testing
          })
        }
        break
      case 'approval':
        // For testing, send approval reminder regardless of agent state
        const approvalAgent = await db.query.agentsTable.findFirst({
          where: eq(agentsTable.userId, userId)
        })
        
        if (!approvalAgent) {
          return res.status(400).json({ error: "No agents found for user. Create an agent first." })
        }
        
        // Temporarily set agent data for testing
        result = await sendPostApprovalReminderEmail(userId)
        break
      case 'first-action':
        // For testing, we'll send a sample first action email
        const { sendAgentFirstActionEmail } = await import("../notifications/sendAgentFirstActionEmail")
        
        // Find an agent for this user
        const firstActionAgent = await db.query.agentsTable.findFirst({
          where: eq(agentsTable.userId, userId)
        })
        
        if (!firstActionAgent) {
          return res.status(400).json({ error: "No agents found for user. Create an agent first." })
        }
        
        // Find an action or skip the action lookup for testing
        const action = await db.query.actionsTable.findFirst({
          where: and(
            eq(actionsTable.agentId, firstActionAgent.id),
            eq(actionsTable.status, "approved")
          )
        })
        
        if (!action) {
          // For testing, we'll create a mock action ID and modify the email function
          logger.info("[retention-router] No approved actions found, sending test email with mock data")
        }
        
        result = await sendAgentFirstActionEmail(
          userId, 
          firstActionAgent.id, 
          action?.id || crypto.randomUUID(), // Use a valid UUID
          force // Pass the force flag
        )
        break
      default:
        return res.status(400).json({ error: "Invalid email type. Valid types: weekly, retention, approval, first-action" })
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

export default retentionRouter