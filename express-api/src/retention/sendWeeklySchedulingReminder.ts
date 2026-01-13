import {
  actionsTable,
  agentsTable,
  and,
  db,
  eq,
  gte,
  retentionEmailsTable,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import dotenv from "dotenv"
import { escape } from "html-escaper"
import { formatFirstName } from "../utils/format-name"

dotenv.config()

interface WeeklyReminderData {
  email: string
  fullName: string
  agentCount: number
  hasScheduledPosts: boolean
}

export async function sendWeeklySchedulingReminder(userId: string, forceResend: boolean = false) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    logger.error("[sendWeeklySchedulingReminder] SENDGRID_API_KEY is not set")
    return { success: false, error: "Email service not configured" }
  }

  try {
    // Check if we've already sent a weekly reminder this week
    const oneWeekAgo = new Date()
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7)

    const recentEmail = await db.query.retentionEmailsTable.findFirst({
      where: and(
        eq(retentionEmailsTable.userId, userId),
        eq(retentionEmailsTable.emailType, "weekly_scheduling_reminder"),
        gte(retentionEmailsTable.sentAt, oneWeekAgo),
      ),
      orderBy: (emails, { desc }) => [desc(emails.sentAt)],
    })

    if (recentEmail && !forceResend) {
      logger.info(
        `[sendWeeklySchedulingReminder] Skipping user ${userId} - weekly reminder sent recently on ${recentEmail.sentAt}`,
      )
      return { success: true, message: "Email sent recently" }
    }

    // Get user info
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user) {
      logger.error("[sendWeeklySchedulingReminder] User not found")
      return { success: false, error: "User not found" }
    }

    // Check email preferences
    const emailPrefs = (user.emailPreferences as any) || { weekly_digest: true }
    if (!emailPrefs.weekly_digest && !forceResend) {
      logger.info(
        `[sendWeeklySchedulingReminder] Skipping user ${userId} - opted out of weekly reminders`,
      )
      return { success: true, message: "User opted out of weekly reminders" }
    }

    // Get user's agent count
    let userAgents: any[] = []
    try {
      userAgents = await db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, userId),
      })
    } catch (error) {
      logger.error(`Error fetching agents for user ${userId}:`, error)
      userAgents = []
    }

    // Check if user has any scheduled posts for the upcoming week
    const oneWeekFromNow = new Date()
    oneWeekFromNow.setDate(oneWeekFromNow.getDate() + 7)

    // Get scheduled posts through agents relationship
    let scheduledPosts: any[] = []
    try {
      scheduledPosts = (await db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, userId),
        with: {
          actions: {
            where: and(eq(actionsTable.status, "scheduled"), gte(actionsTable.postAt, new Date())),
            limit: 1,
          },
        },
      })) as any[]
    } catch (error) {
      logger.error(`Error fetching scheduled posts for user ${userId}:`, error)
      scheduledPosts = []
    }

    const emailData: WeeklyReminderData = {
      email: user.email || "",
      fullName: formatFirstName(user.fullName || ""),
      agentCount: Array.isArray(userAgents) ? userAgents.length : 0,
      hasScheduledPosts:
        Array.isArray(scheduledPosts) &&
        scheduledPosts.some((agent) => agent.actions && agent.actions.length > 0),
    }

    // Get week number to determine which variation to use (1-12)
    const weekNumber = getWeekNumber(new Date())
    const variation = (weekNumber % 12) + 1

    const emailContent = getWeeklyReminderEmailVariation(variation, emailData)
    const subject = emailContent.subject
    const htmlContent = emailContent.html

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: emailData.email, name: emailData.fullName }],
            subject: subject,
          },
        ],
        from: {
          email: "matt@heysquib.com",
          name: "Squib Labs",
        },
        content: [
          {
            type: "text/html",
            value: htmlContent,
          },
        ],
      }),
    })

    if (!response.ok) {
      logger.error(
        `[sendWeeklySchedulingReminder] Failed to send email to ${emailData.email}: ${response.statusText}`,
      )
      // Track failed email attempt
      await db.insert(retentionEmailsTable).values({
        userId: userId,
        emailType: "weekly_scheduling_reminder",
        success: false,
        error: response.statusText,
      })
      return { success: false, error: `Failed to send email: ${response.statusText}` }
    }

    // Track successful email send
    await db.insert(retentionEmailsTable).values({
      userId: userId,
      emailType: "weekly_scheduling_reminder",
      success: true,
    })

    logger.info(
      `[sendWeeklySchedulingReminder] Successfully sent weekly reminder to ${emailData.email}`,
    )
    return { success: true }
  } catch (error) {
    logger.error("[sendWeeklySchedulingReminder] Error:", error)
    return { success: false, error: "Failed to send weekly reminder email" }
  }
}

function getWeekNumber(date: Date): number {
  const firstDayOfYear = new Date(date.getFullYear(), 0, 1)
  const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000
  return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7)
}

interface EmailContent {
  subject: string
  html: string
}

function getWeeklyReminderEmailVariation(
  variation: number,
  data: WeeklyReminderData,
): EmailContent {
  const variations: Record<number, EmailContent> = {
    1: getVariation1(data),
    2: getVariation2(data),
    3: getVariation3(data),
    4: getVariation4(data),
    5: getVariation5(data),
    6: getVariation6(data),
    7: getVariation7(data),
    8: getVariation8(data),
    9: getVariation9(data),
    10: getVariation10(data),
    11: getVariation11(data),
    12: getVariation12(data),
  }

  return variations[variation] || variations[1]
}

// Variation 1: Original - Focus on planning
function getVariation1(data: WeeklyReminderData): EmailContent {
  const subject = "🗓️ Don't Forget to Schedule Your Week's Posts!"
  const html = getWeeklyReminderEmailHtml(data, {
    headline: "Ready to Plan Your Week? 📅",
    intro:
      "Happy Sunday! It's the perfect time to schedule your social media posts for the upcoming week.",
    tips: [
      { day: "Monday & Tuesday", content: "Share motivational content to start the week strong" },
      { day: "Wednesday & Thursday", content: "Post educational content and industry insights" },
      { day: "Friday", content: "Lighter content, behind-the-scenes, or weekend tips" },
      { day: "Weekends", content: "Engage with trending topics and community discussions" },
    ],
    powerTip:
      'Use the bulk scheduling feature to plan multiple posts at once. You can schedule up to <strong>50 posts per week</strong> across all your agents. Just click "Bulk Schedule" in your calendar view!',
  })
  return { subject, html }
}

// Variation 2: Momentum Monday focus
function getVariation2(data: WeeklyReminderData): EmailContent {
  const subject = "🚀 Set Your Content on Autopilot for the Week"
  const html = getWeeklyReminderEmailHtml(data, {
    headline: "Time to Set Your Week in Motion! 🚀",
    intro: "Sunday planning = stress-free week ahead. Let's get your content strategy locked in!",
    tips: [
      { day: "Monday Morning", content: "Kick off with inspiring quotes or weekly goals" },
      { day: "Midweek", content: "Share tips, tutorials, or how-to content" },
      { day: "Thursday", content: "Throwback content or case studies" },
      { day: "Friday & Weekend", content: "Fun facts, polls, or community engagement posts" },
    ],
    powerTip:
      "Did you know? Users who schedule on Sundays are <strong>85% more consistent</strong> with their posting schedule. Join the Sunday planners club!",
  })
  return { subject, html }
}

// Variation 3: Growth mindset
function getVariation3(data: WeeklyReminderData): EmailContent {
  const subject = "📈 Your Weekly Content Strategy Awaits"
  const html = getWeeklyReminderEmailHtml(data, {
    headline: "Let's Grow Your Audience This Week! 📈",
    intro:
      "Consistency is the secret to social media growth. Let's map out your content for maximum impact.",
    tips: [
      { day: "Early Week", content: "Hook your audience with valuable insights" },
      { day: "Midweek", content: "Share your expertise and thought leadership" },
      { day: "Late Week", content: "Build community with interactive content" },
      { day: "Weekend", content: "Showcase personality and behind-the-scenes" },
    ],
    powerTip:
      "Growth hack: Schedule posts for when your audience is most active. Check your analytics to find your <strong>golden hours</strong>!",
  })
  return { subject, html }
}

// Variation 4: Time-saving angle
function getVariation4(data: WeeklyReminderData): EmailContent {
  const subject = "⏰ 10 Minutes Now = Hours Saved This Week"
  const html = getWeeklyReminderEmailHtml(data, {
    headline: "Save Hours This Week with Smart Scheduling ⏰",
    intro:
      "Spend 10 minutes now scheduling, and reclaim hours throughout your week. Let's make it happen!",
    tips: [
      { day: "Monday", content: "Start strong with your best content" },
      { day: "Tuesday-Thursday", content: "Mix educational and entertaining posts" },
      { day: "Friday", content: "Celebrate wins and share achievements" },
      { day: "Weekend", content: "Connect personally with your audience" },
    ],
    powerTip:
      "Time-saver alert: Use templates for recurring content types. Create once, <strong>reuse forever</strong>!",
  })
  return { subject, html }
}

// Variation 5: Engagement focus
function getVariation5(data: WeeklyReminderData): EmailContent {
  const subject = "💬 Boost Your Engagement This Week"
  const html = getWeeklyReminderEmailHtml(data, {
    headline: "Ready to Spark More Conversations? 💬",
    intro:
      "The best time to boost engagement? When you plan ahead. Let's schedule content that gets people talking!",
    tips: [
      { day: "Monday", content: "Ask thought-provoking questions" },
      { day: "Tuesday & Wednesday", content: "Share controversial (but respectful) opinions" },
      { day: "Thursday", content: "Create polls or this-or-that posts" },
      { day: "Friday-Sunday", content: "Respond to trends and join conversations" },
    ],
    powerTip:
      "Engagement secret: Posts with questions get <strong>3x more comments</strong>. Try ending each post with a conversation starter!",
  })
  return { subject, html }
}

// Variation 6: Success stories
function getVariation6(data: WeeklyReminderData): EmailContent {
  const subject = "✨ Join Thousands Planning Their Best Week Yet"
  const html = getWeeklyReminderEmailHtml(data, {
    headline: "Your Most Successful Week Starts Now ✨",
    intro: "Top creators schedule on Sunday. Join them in setting up a week of impactful content!",
    tips: [
      { day: "Monday & Tuesday", content: "Lead with value-packed content" },
      { day: "Wednesday", content: "Share wins and client testimonials" },
      { day: "Thursday & Friday", content: "Educate and inspire your followers" },
      { day: "Weekend", content: "Build authentic connections" },
    ],
    powerTip:
      "Success story: Users who schedule weekly see <strong>5x more follower growth</strong> than sporadic posters!",
  })
  return { subject, html }
}

// Variation 7: Fresh start
function getVariation7(data: WeeklyReminderData): EmailContent {
  const subject = "🌟 Fresh Week, Fresh Content Strategy"
  const html = getWeeklyReminderEmailHtml(data, {
    headline: "Start Fresh with a Full Content Calendar 🌟",
    intro: "New week, new opportunities! Let's fill your calendar with content that resonates.",
    tips: [
      { day: "Monday", content: "Motivate with fresh perspectives" },
      { day: "Tuesday-Wednesday", content: "Teach something valuable" },
      { day: "Thursday", content: "Share industry news or updates" },
      { day: "Friday-Sunday", content: "Entertain and engage casually" },
    ],
    powerTip:
      "Fresh content tip: Repurpose your best posts with new angles. One idea can become <strong>5 different posts</strong>!",
  })
  return { subject, html }
}

// Variation 8: Strategic approach
function getVariation8(data: WeeklyReminderData): EmailContent {
  const subject = "🎯 Strategic Content Planning Time"
  const html = getWeeklyReminderEmailHtml(data, {
    headline: "Think Strategic, Post Automatic 🎯",
    intro: "Smart creators plan ahead. Let's strategically schedule your week for maximum impact.",
    tips: [
      { day: "Monday", content: "Set the week's theme or topic" },
      { day: "Tuesday-Wednesday", content: "Deep dive into your expertise" },
      { day: "Thursday", content: "Address common questions or pain points" },
      { day: "Friday-Weekend", content: "Celebrate and connect with your community" },
    ],
    powerTip:
      "Strategy tip: Create content pillars and rotate between them. This ensures <strong>balanced, diverse content</strong> all week!",
  })
  return { subject, html }
}

// Variation 9: Community building
function getVariation9(data: WeeklyReminderData): EmailContent {
  const subject = "🤝 Build Your Community This Week"
  const html = getWeeklyReminderEmailHtml(data, {
    headline: "Time to Strengthen Your Community Bonds 🤝",
    intro: "Great communities are built with consistent, valuable content. Let's plan your week!",
    tips: [
      { day: "Monday", content: "Welcome new followers and set expectations" },
      { day: "Tuesday-Wednesday", content: "Share user-generated content or testimonials" },
      { day: "Thursday", content: "Host Q&A or discussion threads" },
      { day: "Friday-Weekend", content: "Celebrate community wins and milestones" },
    ],
    powerTip:
      "Community hack: Feature a follower each week. It builds loyalty and encourages <strong>more engagement</strong>!",
  })
  return { subject, html }
}

// Variation 10: Productivity angle
function getVariation10(data: WeeklyReminderData): EmailContent {
  const subject = "⚡ Productivity Hack: Schedule Your Week Now"
  const html = getWeeklyReminderEmailHtml(data, {
    headline: "Unlock Peak Productivity This Week ⚡",
    intro:
      "Productive creators batch their content. Join them by scheduling your entire week right now!",
    tips: [
      { day: "Monday", content: "Share productivity tips or morning routines" },
      { day: "Tuesday-Wednesday", content: "Document your process or workflow" },
      { day: "Thursday", content: "Share tools and resources" },
      { day: "Friday-Weekend", content: "Reflect on wins and lessons learned" },
    ],
    powerTip:
      "Productivity boost: Batch similar content types together. Create all your graphics at once for <strong>maximum efficiency</strong>!",
  })
  return { subject, html }
}

// Variation 11: Trend-focused
function getVariation11(data: WeeklyReminderData): EmailContent {
  const subject = "🔥 Stay Ahead of Trends This Week"
  const html = getWeeklyReminderEmailHtml(data, {
    headline: "Ride the Wave of Weekly Trends 🔥",
    intro:
      "Stay relevant by planning ahead while leaving room for trending topics. Let's set up your week!",
    tips: [
      { day: "Monday", content: "Jump on Monday motivation trends" },
      { day: "Tuesday", content: "Share transformation or progress updates" },
      { day: "Wednesday", content: "Wisdom Wednesday or midweek check-ins" },
      { day: "Thursday-Weekend", content: "Throwback Thursday, Friday feels, and weekend vibes" },
    ],
    powerTip:
      "Trend tip: Schedule 70% evergreen content, leave 30% open for <strong>trending opportunities</strong>!",
  })
  return { subject, html }
}

// Variation 12: Achievement-oriented
function getVariation12(data: WeeklyReminderData): EmailContent {
  const subject = "🏆 Set Up Your Week for Success"
  const html = getWeeklyReminderEmailHtml(data, {
    headline: "Champion Your Content Game This Week 🏆",
    intro: "Winners plan ahead. Let's set up a week of content that achieves your goals!",
    tips: [
      { day: "Monday", content: "Set weekly goals and intentions" },
      { day: "Tuesday-Wednesday", content: "Share progress and small wins" },
      { day: "Thursday", content: "Provide value through lessons learned" },
      { day: "Friday-Weekend", content: "Celebrate achievements and inspire others" },
    ],
    powerTip:
      "Achievement unlocked: Consistent schedulers see <strong>10x more profile visits</strong> than irregular posters!",
  })
  return { subject, html }
}

function getWeeklyReminderEmailHtml(
  data: WeeklyReminderData,
  content: {
    headline: string
    intro: string
    tips: Array<{ day: string; content: string }>
    powerTip: string
  },
): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"

  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="text-align: left; margin-bottom: 30px;">
        <img src="https://heysquib.com/branding/internal/logo.png" 
             alt="Squib Logo" 
             style="width: 90px; height: auto; max-width: 100%;" />
      </div>
      
      <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
        ${escape(data.fullName)}, ${content.headline}
      </h1>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        ${content.intro} 
        ${data.hasScheduledPosts ? "We see you've already scheduled some posts - great job! 🎉" : "Let's get your content calendar filled up!"}
      </p>
      
      ${
        data.agentCount > 0
          ? `
      <div style="background-color: #f0fdf4; border-left: 4px solid #10b981; padding: 20px; margin: 25px 0;">
        <p style="color: #065f46; font-size: 16px; margin: 0;">
          <strong>✅ You have ${data.agentCount} active agent${data.agentCount > 1 ? "s" : ""}</strong> ready to create amazing content for you!
        </p>
      </div>
      `
          : `
      <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 20px; margin: 25px 0;">
        <p style="color: #92400e; font-size: 16px; margin: 0;">
          <strong>🚀 Get started!</strong> Create your first AI agent to begin automating your social media.
        </p>
      </div>
      `
      }
      
      <h2 style="color: #1a1a1a; font-size: 22px; margin: 30px 0 20px 0;">
        Why Schedule Your Posts? 📊
      </h2>
      
      <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <table style="width: 100%;" cellpadding="0" cellspacing="0">
          <tr style="margin-bottom: 15px;">
            <td style="width: 40px; vertical-align: top; padding-bottom: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-size: 18px;">📈</div>
            </td>
            <td style="vertical-align: top; padding-bottom: 15px;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">3x More Engagement</strong>
              <span style="color: #6b7280; font-size: 14px;">
                Posts scheduled at optimal times get significantly more views and interactions.
              </span>
            </td>
          </tr>
          <tr style="margin-bottom: 15px;">
            <td style="width: 40px; vertical-align: top; padding-bottom: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-size: 18px;">⏰</div>
            </td>
            <td style="vertical-align: top; padding-bottom: 15px;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Save Time All Week</strong>
              <span style="color: #6b7280; font-size: 14px;">
                Set it once on Sunday and let your agents handle the rest throughout the week.
              </span>
            </td>
          </tr>
          <tr>
            <td style="width: 40px; vertical-align: top;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-size: 18px;">🎯</div>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Consistent Presence</strong>
              <span style="color: #6b7280; font-size: 14px;">
                Stay top-of-mind with your audience by maintaining a regular posting schedule.
              </span>
            </td>
          </tr>
        </table>
      </div>
      
      <h3 style="color: #1a1a1a; font-size: 20px; margin: 30px 0 15px 0;">
        📚 Quick Scheduling Tips:
      </h3>
      
      <div style="background-color: #ede9fe; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <ul style="color: #1a1a1a; font-size: 15px; line-height: 1.8; margin: 0; padding-left: 20px;">
          ${content.tips.map((tip) => `<li><strong>${tip.day}:</strong> ${tip.content}</li>`).join("")}
        </ul>
      </div>
      
      <div style="text-align: center; margin: 35px 0;">
        <a href="${appUrl}/dashboard/overview" 
           style="background-color: #8b5cf6; color: white; padding: 16px 40px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
          Schedule My Week's Posts →
        </a>
      </div>
      
      <div style="background-color: #f9fafb; border-radius: 8px; padding: 20px; margin: 25px 0;">
        <h4 style="color: #1a1a1a; margin-top: 0; margin-bottom: 10px;">
          🔥 Power User Tip:
        </h4>
        <p style="color: #6b7280; font-size: 14px; margin: 0;">
          ${content.powerTip}
        </p>
      </div>
      
      ${
        !data.hasScheduledPosts
          ? `
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-top: 30px;">
        <strong>Need help getting started?</strong> Check out our 
        <a href="${appUrl}/dashboard/overview" style="color: #8b5cf6; text-decoration: none;">scheduling guide</a> 
        or reply to this email - I'm always happy to help!
      </p>
      `
          : `
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-top: 30px;">
        <strong>Want to maximize your reach?</strong> Try experimenting with different posting times this week. 
        Our analytics dashboard will show you when your audience is most active!
      </p>
      `
      }
      
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
      
      <p style="color: #6b7280; font-size: 14px; text-align: center;">
        Here's to a productive week ahead! 🚀<br>
        Matt & The Squib Team<br>
        <a href="https://heysquib.com" style="color: #8b5cf6; text-decoration: none;">heysquib.com</a>
      </p>
      
      <p style="color: #9ca3af; font-size: 12px; text-align: center; margin-top: 20px;">
        You're receiving this weekly reminder because you have an active Squib account. 
        <a href="${appUrl}/dashboard/settings/account" style="color: #9ca3af;">Manage email settings</a>
      </p>
    </div>
  `
}
